'use strict';
// The tour has no title screen. Go straight to the selected campus view.
window.createGameModes = function ({state, room, stop, settings, releaseControls}) {
  const $ = id => document.getElementById(id);
  const pause = $('pauseMenu');
  state.game = 'explore';
  state.album.selectMode('explore');
  state.interiors.audio.prepare();
  function showPause() {
    if (pause.open) return;
    releaseControls();
    $('pauseTitle').textContent = room.active ? '游览菜单' : '漫游交大';
    $('pauseNotice').textContent = room.active ? '好友同行仍在运行' : '';
    pause.showModal();
  }
  $('pauseBtn').onclick = () => { $('hub').close(); showPause(); };
  $('aboutBtn').onclick = () => $('aboutGame').showModal();
  // The field guide only changes the visible instructions. The active mode
  // and the focused building are read again each time the dialog opens.
  const guide = $('help'), topics = $('helpTabs');
  const pages = [...$('helpPages').children];
  function displayTopic(selected) {
    for (const page of pages) {
      const tab = $(page.id + '-tab'), active = page === selected;
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      page.hidden = !active;
    }
    selected.scrollTop = 0;
    const tab = $(selected.id + '-tab');
    tab.focus({preventScroll:true});
    tab.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  for (const page of pages) {
    const tab = document.createElement('button');
    tab.id = page.id + '-tab';
    tab.textContent = page.dataset.tab;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',page.id);
    page.setAttribute('role','tabpanel');
    page.setAttribute('aria-labelledby',tab.id);
    page.tabIndex = 0;
    tab.onclick = () => displayTopic(page);
    topics.append(tab);
  }
  const compactGuide = matchMedia('(max-width:520px) and (min-height:490px)');
  function orientGuide() {
    topics.setAttribute('aria-orientation', compactGuide.matches ? 'horizontal' : 'vertical');
    topics.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'});
  }
  compactGuide.addEventListener('change', () => { if (guide.open) orientGuide(); });
  topics.onkeydown = e => {
    const tabs = [...topics.children].filter(tab => !tab.hidden);
    const index = tabs.indexOf(e.target);
    const step = compactGuide.matches ? Math.min(4,tabs.length) : 1;
    const next = {ArrowUp:index-step, ArrowLeft:index-1, ArrowRight:index+1,
                  ArrowDown:index+step, Home:0, End:tabs.length-1}[e.key];
    if (index < 0 || next === undefined || e.metaKey || e.altKey || e.ctrlKey) return;
    e.preventDefault();
    tabs[(next + tabs.length) % tabs.length].click();
  };
  function showGuide() {
    stop();
    const mode = state.game, party = room.active;
    const solo = !party;
    $('helpMode').textContent = party ? '好友同行' : '漫游交大';
    for (const tip of guide.querySelectorAll('p[data-solo],p[data-party]'))
      tip.hidden = tip.hasAttribute('data-party') !== party;
    let start = $('keys-' + mode) || $('keys-common');
    const place = state.interiors.footOnly && state.interiors.scene?.site.id;
    for (const page of pages) {
      const {controls} = page.dataset;
      const allowed = (!controls || mode === 'menu' || controls.split(' ').includes(mode))
                   && (solo || !page.hasAttribute('data-solo'));
      $(page.id + '-tab').hidden = !allowed;
      if (allowed && place && page.dataset.place === place) start = page;
      if (allowed && page.dataset.place && !page.querySelector('img')) {
        const photo = document.querySelector('#doors [data-site="' + page.dataset.place + '"] img');
        if (photo) page.querySelector('h3').prepend(photo.cloneNode());
      }
    }
    guide.showModal();
    displayTopic(start);
    orientGuide();
  }
  document.querySelectorAll('[data-help]').forEach(b => b.onclick = showGuide);
  document.querySelectorAll('[data-settings]').forEach(b => b.onclick = () => settings(true));
  function key(e) {
    const open = document.querySelector('dialog[open]');
    if (open) return pause.open || ['album','boardDesk','messageDesk','aboutGame'].includes(open.id);
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) {
        if (!state.interiors?.putBack()) showPause();
      }
      return true;
    }
    return false;
  }
  document.addEventListener('pointerlockchange', () => {
    if (state.unlocking && !document.pointerLockElement) { state.unlocking = false; return; }
    // Chrome may consume the first Escape while releasing pointer lock.
    if (!document.pointerLockElement && document.hasFocus() && !document.querySelector('dialog[open]') && state.hp)
      showPause();
  });
  function invitation() {
    if (room.active || !/^#room=/i.test(location.hash)) return;
    room.invitation();
  }
  window.addEventListener('hashchange', invitation);
  invitation();
  return {key, showPause};
};
