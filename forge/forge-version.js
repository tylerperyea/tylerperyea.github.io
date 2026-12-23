// version.json supplies release metadata for the badge and repository links.
(function () {
  'use strict';

  let metadata = null;
  let loading = null;
  let popover = null;
  let badgeBound = false;

  const badgeLabel = 'FORGE IDE version details';
  const getBadge = () => document.getElementById('versionBadge');
  const cleanText = value => typeof value === 'string' ? value.trim() : '';

  function cleanHttpUrl(value) {
    const text = cleanText(value);
    if (!text) return '';
    try {
      const url = new URL(text, window.location.href);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  }

  function normalize(raw) {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      version: cleanText(source.version).replace(/^v/i, ''),
      repositoryUrl: cleanHttpUrl(source.repositoryUrl),
      releaseNotes: cleanHttpUrl(source.releaseNotes || source.releaseNotesUrl)
    };
  }

  async function load() {
    if (metadata) return metadata;
    if (loading) return loading;

    loading = fetch('version.json', {
      cache: 'no-cache',
      headers: { Accept: 'application/json' }
    }).then(response => {
      if (!response.ok) throw new Error(`version.json returned ${response.status}`);
      return response.json();
    }).then(raw => {
      metadata = normalize(raw);
      return metadata;
    }).catch(error => {
      loading = null;
      console.warn('[FORGE] Could not load version metadata:', error);
      return null;
    });
    return loading;
  }

  function apply(root = document) {
    if (!metadata || !root || !root.querySelectorAll) return;
    const { repositoryUrl, releaseNotes, version } = metadata;
    for (const [selector, url] of [
      ['[data-forge-repository-link]', repositoryUrl],
      ['[data-forge-release-notes-link]', releaseNotes]
    ]) {
      if (url) root.querySelectorAll(selector).forEach(link => { link.href = url; });
    }

    if (root !== document) return;
    const badge = getBadge();
    if (badge) {
      if (version) badge.textContent = `v${version}`;
      if (releaseNotes || repositoryUrl) badge.href = releaseNotes || repositoryUrl;
      badge.title = badgeLabel;
    }
    if (version) {
      document.querySelectorAll('[data-forge-version]').forEach(el => {
        el.textContent = version;
      });
    }
  }

  function closePopover() {
    if (!popover) return;
    popover.hidden = true;
    getBadge()?.setAttribute('aria-expanded', 'false');
  }

  function appendLink(label, url) {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = label;
    link.style.cssText = 'display:block;padding:7px 9px;border-radius:4px;' +
      'color:#4fc3f7;text-decoration:none;font-size:0.88em;';
    link.addEventListener('mouseenter', () => { link.style.background = '#333337'; });
    link.addEventListener('mouseleave', () => { link.style.background = ''; });
    popover.appendChild(link);
  }

  function renderPopover() {
    if (!popover) {
      popover = document.createElement('div');
      popover.id = 'forgeVersionPopover';
      popover.hidden = true;
      popover.setAttribute('role', 'dialog');
      popover.setAttribute('aria-label', badgeLabel);
      popover.style.cssText = 'position:fixed;z-index:10000;box-sizing:border-box;' +
        'min-width:220px;max-width:320px;padding:10px;background:#252526;' +
        'border:1px solid #3e3e42;border-radius:7px;box-shadow:0 8px 24px rgba(0,0,0,.35);' +
        'color:#d4d4d4;font-family:Arial,sans-serif;';
      document.body.appendChild(popover);
    }

    const heading = document.createElement('div');
    heading.textContent = metadata.version ? `FORGE IDE v${metadata.version}` : 'FORGE IDE';
    heading.style.cssText = 'font-weight:600;font-size:0.9em;padding:3px 8px 8px;' +
      'margin-bottom:4px;border-bottom:1px solid #3e3e42;';
    popover.replaceChildren(heading);
    appendLink('GitLab Repository ↗', metadata.repositoryUrl);
    appendLink('Release Notes ↗', metadata.releaseNotes);
  }

  function bindBadge(badge) {
    if (!badge || badgeBound) return;
    badgeBound = true;
    badge.setAttribute('aria-haspopup', 'dialog');
    badge.setAttribute('aria-expanded', 'false');
    badge.addEventListener('click', event => {
      event.preventDefault();
      if (popover && !popover.hidden) {
        closePopover();
        return;
      }
      renderPopover();
      popover.hidden = false;
      const rect = badge.getBoundingClientRect();
      const maxLeft = window.innerWidth - (popover.offsetWidth || 240) - 8;
      popover.style.left = `${Math.max(8, Math.min(rect.left, maxLeft))}px`;
      popover.style.top = `${rect.bottom + 7}px`;
      badge.setAttribute('aria-expanded', 'true');
    });

    document.addEventListener('click', event => {
      if (popover && !popover.hidden && !badge.contains(event.target) &&
          !popover.contains(event.target)) closePopover();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closePopover();
    });
    window.addEventListener('resize', closePopover);
    window.addEventListener('scroll', closePopover, true);
  }

  async function init() {
    const badge = getBadge();
    if (badge) badge.textContent = 'v…';
    if (await load()) {
      apply();
      bindBadge(getBadge());
    }
  }

  window.ForgeVersion = { load, apply, get: () => metadata ? { ...metadata } : null };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();