(() => {
  'use strict';

  const ENDPOINT = "https://script.google.com/macros/s/AKfycby0K3Yqbjhtd8sxIpC451GUl2ZII3TcIGLdF2e7UifOAJF7YPXDQTMETQD76-PKIGlp/exec";
  const VALID_KEYS = new Set(["bad-decision", "yearner", "adventure", "sweetheart", "aristocrat"]);

  // One canonical endpoint for the whole House. Review forms and the Trophy
  // Case can use this too, so a future deployment URL only needs changing here.
  window.WEENKI_HOUSE_ENDPOINT = ENDPOINT;

  const parts = window.location.pathname.split('/').filter(Boolean);
  const key = parts[parts.length - 1] || '';
  if (!VALID_KEYS.has(key)) return;

  // Reserve space for the full dossier, including longer published profiles.
  // Keep the artwork, card styling, hover treatments and contents unchanged.
  const layoutStyle = document.createElement('style');
  layoutStyle.textContent = `
    .parcel > .artifact-wrap { flex-shrink: 0 !important; }
    .experience:not(.opened) > .reveal { position: absolute !important; margin-top: 0 !important; }
    .experience.opened > .parcel { position: absolute !important; top: 0; }
    .experience.opened > .reveal { position: relative !important; inset: auto !important; margin-top: 0 !important; }
  `;
  document.head.appendChild(layoutStyle);
  const layoutExperience = document.getElementById('experience');
  const layoutWrap = document.querySelector('.artifact-wrap');
  const layoutTag = document.querySelector('.artifact-wrap .gift-tag');
  let layoutFrame = 0;
  function reserveDossierSpace() {
    layoutFrame = 0;
    if (!layoutWrap || !layoutTag || layoutExperience?.classList.contains('opened') || layoutExperience?.classList.contains('opening')) return;
    const wrapBounds = layoutWrap.getBoundingClientRect();
    const tagBounds = layoutTag.getBoundingClientRect();
    const clearance = Math.ceil(Math.max(0, tagBounds.bottom - wrapBounds.bottom) + 28);
    if (layoutWrap.style.marginBottom !== clearance + 'px') layoutWrap.style.setProperty('margin-bottom', clearance + 'px', 'important');
  }
  function queueDossierLayout() {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(reserveDossierSpace);
  }
  if (layoutWrap && layoutTag) {
    if ('ResizeObserver' in window) {
      const layoutObserver = new ResizeObserver(queueDossierLayout);
      layoutObserver.observe(layoutWrap);
      layoutObserver.observe(layoutTag);
    }
    if (layoutExperience && 'MutationObserver' in window) {
      new MutationObserver(queueDossierLayout).observe(layoutExperience, { attributes: true, attributeFilter: ['class'] });
    }
    document.querySelector('.artifact-image')?.addEventListener('load', queueDossierLayout);
    window.addEventListener('resize', queueDossierLayout);
    if (document.fonts) document.fonts.ready.then(queueDossierLayout);
    queueDossierLayout();
  }


  function setText(selector, value) {
    const el = document.querySelector(selector);
    if (el && value !== undefined && value !== null) el.textContent = value;
  }

  function applyConfig(config) {
    if (!config || !config.book || !config.profile || !config.reveal) return;

    window.currentDateConfig = config;

    // The route remains a stable apartment ID; only its public name changes.
    if (config.archetype) {
      setText('.intro h1', config.archetype);
      setText('.gift-tag strong', config.archetype.toUpperCase());
      setText('.profile-type', config.archetype.toUpperCase());
      const artifact = document.querySelector('.artifact-image');
      if (artifact) artifact.alt = 'A sealed appointment for ' + config.archetype;
      const letterLink = document.querySelector('.matchmaker-correspondence a');
      if (letterLink) {
        const destination = new URL('../', window.location.href);
        destination.searchParams.set('write', 'matchmaker');
        destination.searchParams.set('resident', config.archetype);
        letterLink.href = destination.href;
      }
    }


    setText('.teaser', config.profile.teaser);
    setText('.gift-tag > em', config.profile.tagline);
    setText('.open-label small', config.profile.ctaSubline);
    setText('.match-sub', config.reveal.matchSub);
    setText('.verdict', config.reveal.verdict);
    setText('.details-title', config.reveal.detailsTitle);

    // Profile rows stay in the exact existing layout; only the words change.
    const rowEls = [...document.querySelectorAll('.profile-lines > span')];
    (config.profile.rows || []).slice(0, 3).forEach((row, i) => {
      if (!rowEls[i]) return;
      const b = document.createElement('b');
      b.textContent = row.label || '';
      rowEls[i].replaceChildren(b, document.createTextNode(' ' + (row.value || '')));
    });

    // CTA text is a direct text node between the decorative symbols.
    const openLabel = document.querySelector('.open-label');
    if (openLabel && config.profile.cta) {
      const directTextNodes = [...openLabel.childNodes].filter(
        node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()
      );
      if (directTextNodes.length) {
        directTextNodes[0].textContent = '\n          ' + config.profile.cta + '\n          ';
      }
    }

    const coverCard = document.querySelector('.cover-card');
    const coverLink = document.querySelector('.cover-link');
    const coverImg = document.querySelector('.book-cover');
    const titleEl = document.querySelector('.cover-caption strong');
    const authorEl = document.querySelector('.cover-caption span');

    if (titleEl) titleEl.textContent = config.book.title || '';
    if (authorEl) authorEl.textContent = config.book.author || '';

    if (coverLink) {
      coverLink.href = config.book.sourceUrl || '#';
      coverLink.setAttribute(
        'aria-label',
        `View ${config.book.title || 'this book'} by ${config.book.author || 'the author'}`
      );
    }

    if (coverImg) {
      coverImg.src = config.book.coverUrl || '';
      coverImg.alt = `Cover of ${config.book.title || 'the book'} by ${config.book.author || 'the author'}`;
    }

    if (coverCard) {
      coverCard.setAttribute(
        'aria-label',
        `Your date is ${config.book.title || 'Unknown'} by ${config.book.author || 'Unknown'}`
      );
    }

    const message = document.querySelector('.message');
    if (message) {
      const lead = document.createTextNode((config.reveal.messageLead || 'You chose') + ' ');
      const strong = document.createElement('strong');
      strong.textContent = (config.archetype || '') + '.';
      const br = document.createElement('br');
      const body = document.createTextNode(config.reveal.messageBody || '');
      message.replaceChildren(lead, strong, br, body);
    }

    const chips = document.querySelector('.chips');
    if (chips) {
      chips.replaceChildren();
      const tropes = (config.reveal.tropes || [])
        .flatMap(trope => String(trope || '').split(/\r?\n|\\n|,/))
        .map(trope => trope.trim())
        .filter(Boolean);

      tropes.forEach(trope => {
        const span = document.createElement('span');
        span.textContent = trope;
        chips.appendChild(span);
      });
    }

    const warning = document.querySelector('.warning-note p');
    if (warning) {
      const strong = document.createElement('strong');
      strong.textContent = 'House warning:';
      warning.replaceChildren(
        strong,
        document.createTextNode(' ' + (config.reveal.warning || ''))
      );
    }

    document.title = `${config.archetype || 'Blind Date'} · Blind Date With a Book`;
    document.documentElement.dataset.houseConfig = 'loaded';
    document.getElementById('house-loading')?.remove();
    queueDossierLayout();
  }

  const cacheKey = 'weenki:apartment:v1:' + ENDPOINT + ':' + key;
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved && saved.config) {
      window.currentHouseRound = saved.round || null;
      applyConfig(saved.config);
    }
  } catch (_) {}

  let refreshInFlight = false;

  function requestConfig() {
    if (refreshInFlight) return;
    refreshInFlight = true;

    const callback = '__weenkiHouseConfig_' + key.replace(/[^a-z0-9]/gi, '_') + '_' + Date.now();
    const script = document.createElement('script');

    let timeout;
    function cleanup() {
      clearTimeout(timeout);
      refreshInFlight = false;
      window[callback] = () => {};
      script.remove();
    }
    function failed() {
      const status = document.getElementById('house-loading');
      if (status) {
        status.textContent = 'The current appointment is taking longer to arrive. ';
        const retry = document.createElement('a');
        retry.href = window.location.href;
        retry.textContent = 'Try again';
        status.appendChild(retry);
      }
      cleanup();
    }
    timeout = setTimeout(failed, 15000);
    window[callback] = payload => {
      try {
        if (payload && payload.success && payload.config) {
          window.currentHouseRound = payload.round || null;
          applyConfig(payload.config);
          if (document.documentElement.dataset.houseConfig === 'loaded') {
            try { localStorage.setItem(cacheKey, JSON.stringify(payload)); } catch (_) {}
          }
        } else {
          failed();
        }
      } finally {
        cleanup();
      }
    };

    script.onerror = failed;

    script.src =
      ENDPOINT +
      '?mode=config' +
      '&key=' + encodeURIComponent(key) +
      '&callback=' + encodeURIComponent(callback) +
      '&v=' + Date.now();

    document.head.appendChild(script);
  }

  requestConfig();

  // If a reader already has an apartment open when a new record is published,
  // refresh when they return to the tab/window. Each request already includes a
  // unique timestamp, so the config response itself cannot be reused from cache.
  window.addEventListener('pageshow', () => requestConfig());

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) requestConfig();
  });

  // Safety net for long-lived open tabs.
  window.setInterval(() => {
    if (!document.hidden) requestConfig();
  }, 60000);
})();
