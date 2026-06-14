'use strict';
const $ = id => document.getElementById(id);
let busy = false;

/* ─────────────────────────────────────────────────
   STATE 1 → 2  :  Wax seal click → envelope opens
─────────────────────────────────────────────────── */
$('waxBtn').addEventListener('click', function () {
  if (busy) return; busy = true;

  $('waxBtn').classList.add('fired');
  setHint('');

  const rig  = $('envRig');
  const card = $('envCardRig');

  // Flap rotates open
  rig.classList.add('flap-open');

  // Card starts rising after flap is mostly open
  setTimeout(() => {
    card.classList.add('rising');
  }, 900);

  // After card has peaked (~2.1s), begin settle-down sequence
  setTimeout(() => {
    settleCard();
  }, 2100);
});

/* ─────────────────────────────────────────────────
   SETTLE  :  Card peaks, then comes back down to
              cover the envelope and sit centered
─────────────────────────────────────────────────── */
function settleCard() {
  const rig  = $('envRig');
  const card = $('envCardRig');

  // Get card's current bounding rect (accounts for translateX(-50%) transform)
  const cardRect = card.getBoundingClientRect();
  const rigRect  = rig.getBoundingClientRect();

  // Target: card settles centered on screen
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // Size card to fit within viewport with padding, respecting portrait ratio
  const ratio   = 1316 / 942;                         // invite-front 942x1316
  const maxH    = vh * 0.82;
  const maxW    = Math.min(vw * 0.62, 560);
  const targetH = Math.min(maxH, maxW * ratio);
  const targetW = targetH / ratio;

  // IMPORTANT: envRig has a CSS filter (drop-shadow) which creates a new
  // containing block, making position:fixed children behave like absolute.
  // Fix: reparent the card to <body> before switching to fixed.
  document.body.appendChild(card);

  // Switch card to fixed — use getBoundingClientRect() values directly
  // since those already account for the translateX(-50%) transform.
  // Set transform:none so the left/top values are the only positioning.
  card.style.position  = 'fixed';
  card.style.transform = 'none';
  card.style.left      = cardRect.left + 'px';
  card.style.top       = cardRect.top  + 'px';
  card.style.width     = cardRect.width + 'px';
  card.style.bottom    = 'auto';
  card.style.opacity   = '1';
  card.style.transition = 'none';
  card.style.zIndex    = '20';
  card.style.pointerEvents = 'none';

  // Force reflow so browser registers starting position before animating
  void card.getBoundingClientRect();

  // Target position: perfectly centered on viewport
  // Use Math.round to avoid sub-pixel blurring
  const tx = Math.round((vw - targetW) / 2);
  const ty = Math.round((vh - targetH) / 2);

  // Animate: card glides DOWN from its peaked position to cover the envelope
  card.style.transition =
    'left 1s cubic-bezier(.4,0,.2,1), ' +
    'top 1s cubic-bezier(.4,0,.2,1), ' +
    'width 1s cubic-bezier(.4,0,.2,1)';
  card.style.left  = tx + 'px';
  card.style.top   = ty + 'px';
  card.style.width = targetW + 'px';

  // After card has settled, show seal hint and make it clickable
  setTimeout(() => {
    setHint('Click the Seal to Open');

    // Add seal button over the wax seal on invite-front.png
    // invite-front 1060×1484: seal at ~50% x, ~82% y
    const btn = document.createElement('button');
    btn.className = 'card-seal-btn';
    btn.setAttribute('aria-label', 'Open the invitation');
    card.appendChild(btn);
    card.style.pointerEvents = 'auto';

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (busy) return; busy = true;
      btn.remove();
      setHint('');
      openGatefold(card, rigRect);
    });

    busy = false;
  }, 1100);
}

/* ─────────────────────────────────────────────────
   STATE 3 → 4  :  Click seal → gatefold unfolds

   Sequence:
   1. Settled card fades out.
   2. gate-wrap appears at SAME portrait dimensions
      as the card — seamless swap. Doors cover it
      showing invite-front halves.
   3. Doors swing open (rotateY) revealing interior.
      The door IMG uses the full invite-front, but each
      door is clipped to its half via overflow:hidden +
      object-position, so they tile perfectly.
─────────────────────────────────────────────────── */
function openGatefold(card) {
  // Fade out the settled fixed card
  card.style.transition = 'opacity .4s ease';
  card.style.opacity    = '0';

  const gateRig = $('gateRig');

  // Build gate-wrap if needed
  if (!gateRig.querySelector('.gate-wrap')) {
    const wrap = document.createElement('div');
    wrap.className = 'gate-wrap';
    while (gateRig.firstChild) wrap.appendChild(gateRig.firstChild);
    gateRig.appendChild(wrap);
  }

  const wrap     = gateRig.querySelector('.gate-wrap');
  const interior = gateRig.querySelector('.gate-interior');
  const doorL    = $('doorLeft');
  const doorR    = $('doorRight');

  // Card dimensions (portrait, as settled on screen)
  const cardW = parseFloat(card.style.width) || card.offsetWidth;
  const cardH = Math.round(cardW * (1316 / 942));

  // ── Step 0: initialise gate-wrap at portrait size, interior hidden ──
  wrap.style.transition  = 'none';
  wrap.style.width       = cardW + 'px';
  wrap.style.height      = cardH + 'px';
  interior.style.opacity    = '0';
  interior.style.transition = 'none';

  // Door images already reference invite-front.png in HTML.
  // Force each door image to fill its panel correctly:
  // Left door: show the LEFT half of invite-front
  // Right door: show the RIGHT half of invite-front
  // Each door panel is 50% wide × 100% tall of the wrap.
  // We set the img to width:200% so the full image spans both doors,
  // each clipped by overflow:hidden on its parent.
  const setDoorImg = (door, side) => {
    const img = door.querySelector('img');
    img.style.position = 'absolute';
    img.style.top      = '0';
    img.style.width    = '200%';
    img.style.height   = '100%';
    img.style.objectFit = 'cover';
    if (side === 'left') {
      img.style.left           = '0';
      img.style.objectPosition = 'left center';
    } else {
      img.style.left           = '-100%';
      img.style.objectPosition = 'right center';
    }
  };
  setDoorImg(doorL, 'left');
  setDoorImg(doorR, 'right');

  // Hide envRig — no longer needed once gatefold takes over
  const envRigEl = $('envRig');
  if (envRigEl) envRigEl.style.display = 'none';
  // Also hide the floating card (reparented to body by settleCard)
  if (card) card.style.display = 'none';

  // Move gateRig to body so it is a direct body child.
  // showRSVP removes all body children except #rsvpRig — this guarantees cleanup.
  document.body.appendChild(gateRig);

  // Show gate-rig (still opacity 0)
  gateRig.classList.remove('hidden');

  requestAnimationFrame(() => requestAnimationFrame(() => {

    // ── Step 1: snap gate-rig visible (no transition on rig opacity yet) ──
    gateRig.classList.add('visible');

    // ── Step 2 (120ms): swing doors open + expand wrap to landscape ──
    setTimeout(() => {
      // Compute target landscape dimensions for the open invite (1536×1024)
      const openRatio = 1536 / 1024;
      const vw2 = window.innerWidth;
      const vh2 = window.innerHeight;
      let openW = Math.min(vw2 * 0.90, 900);
      let openH = openW / openRatio;
      if (openH > vh2 * 0.86) { openH = vh2 * 0.86; openW = openH * openRatio; }
      openW = Math.round(openW); openH = Math.round(openH);

      // Expand wrap to landscape — same timing as door swing
      wrap.style.transition =
        'width 1.2s cubic-bezier(.4,0,.2,1), height 1.2s cubic-bezier(.4,0,.2,1)';
      wrap.style.width  = openW + 'px';
      wrap.style.height = openH + 'px';

      // Interior fades in as doors swing open
      interior.style.transition = 'opacity .65s ease .2s';
      interior.style.opacity    = '1';

      doorL.classList.add('open');
      setTimeout(() => doorR.classList.add('open'), 50);

    }, 120);

    // ── Step 3 (1500ms): show RSVP hint ──
    setTimeout(() => {
      // Move hint to body so showRSVP's cleanup catches it
      const hintEl = $('hint');
      if (hintEl) document.body.appendChild(hintEl);

      setHint('Click Here to RSVP');
      if (hintEl) { hintEl.style.pointerEvents = 'auto'; hintEl.style.cursor = 'pointer'; }
      gateRig.style.cursor = 'pointer';
      gateRig.addEventListener('click', showRSVP, { once: true });
      if (hintEl) hintEl.addEventListener('click', showRSVP, { once: true });
      busy = false;
    }, 1500);

  }));
}

/* ─────────────────────────────────────────────────
   STATE 4 → 5  :  RSVP
─────────────────────────────────────────────────── */
function showRSVP() {
  busy = false;

  // Remove EVERY body child except #rsvpRig and scripts.
  // All animation elements are now body-level (stage, gateRig, envCardRig, hint)
  // so this single sweep clears everything reliably.
  Array.from(document.body.children).forEach(el => {
    if (el.id !== 'rsvpRig' && el.tagName !== 'SCRIPT') el.remove();
  });

  // Show RSVP
  const rsvp = $('rsvpRig');
  rsvp.classList.add('visible');
  rsvp.scrollTop = 0;
}

// ── EmailJS config ──────────────────────────────────────
const EMAILJS_PUBLIC_KEY  = 'LjWkMqrCNMK_pcXz6';
const EMAILJS_SERVICE_ID  = 'service_ci635j7';
const EMAILJS_TEMPLATE_ID = 'template_qnk9exk';
emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });

$('rsvpForm').addEventListener('submit', async e => {
  e.preventDefault();

  const fd = new FormData($('rsvpForm'));

  // Hard validation — all fields required before sending
  const missing = [];
  if (!fd.get('name')    || !fd.get('name').trim())    missing.push('Full Name');
  if (!fd.get('email')   || !fd.get('email').trim())   missing.push('Email Address');
  if (!fd.get('att'))                                  missing.push('Attendance');
  if (!fd.get('starter'))                              missing.push('First Course');
  if (!fd.get('entree'))                               missing.push('Entrée');

  if (missing.length) {
    alert('Please complete the following before submitting:\n\n• ' + missing.join('\n• '));
    return;
  }

  const btn = $('rsvpForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Sending…';
  const payload = {
    submitted:   new Date().toISOString(),
    fullname:    fd.get('name')    || '',
    email:       fd.get('email')   || '',
    attendance:  fd.get('att')     || '',
    firstcourse: fd.get('starter') || '',
    entree:      fd.get('entree')  || ''
  };

  // Send email via EmailJS
  try {
    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, payload);
  } catch(err) {
    console.warn('EmailJS error:', JSON.stringify(err));
  }

  // Hide the form and its header, show the success state
  $('rsvpForm').classList.add('hidden');
  $('rsvpHeader').classList.add('hidden');
  $('rsvpOk').classList.remove('hidden');
});

/* ─────────────────────────────────────────────────
   Hint helper
─────────────────────────────────────────────────── */
function setHint(text) {
  const h = $('hint');
  if (!h) return;
  if (!text) {
    h.classList.add('off');
    h.style.pointerEvents = 'none';
    h.style.cursor = 'default';
  } else {
    h.textContent = text;
    h.classList.remove('off');
  }
}
