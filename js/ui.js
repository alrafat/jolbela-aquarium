/* AquaZen · ui: aquarium toolbar and panels */
(function () {
  'use strict';
  const J = window.J;
  const UI = (J.ui = {});
  const $ = (id) => document.getElementById(id);
  let panel = null, feedT = null, levelDragging = false;

  const SW = { morning: '#d9c08a', afternoon: '#7fc4b4', golden: '#e0a050', monsoon: '#7f93a6', midnight: '#334d8c', firefly: '#a6d96a' };

  UI.init = () => {
    if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) document.querySelector('[data-a=full]').remove();
    for (const el of [$('bar'), $('header')]) {
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-a]');
        if (b) act(b.dataset.a);
      });
    }

    initFish();

    // sound
    $('snd').addEventListener('click', () => {
      if (J.audio.on) { J.audio.disable(); J.settings.soundOn = false; }
      else { J.settings.soundOn = !!J.audio.enable(); }
      J.save(); UI.refresh();
    });
    $('vol').addEventListener('input', (e) => { J.audio.setVolume(+e.target.value); J.save(); });
    $('amb').addEventListener('input', (e) => { J.settings.ambience = +e.target.value; J.audio.setLevels(); J.save(); });
    $('sfx').addEventListener('input', (e) => { J.settings.effects = +e.target.value; J.audio.setLevels(); J.save(); });
    $('foods').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; J.settings.food = b.dataset.f; J.save(); setFeed(true); UI.refresh(); });
    $('blk').addEventListener('input', (e) => { J.settings.blackwater = +e.target.value; J.save(); });
    $('bright').addEventListener('input', (e) => { J.settings.brightness = +e.target.value; J.save(); });
    $('pop').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b || b.dataset.p === J.settings.population) return; J.settings.population = b.dataset.p; L.applyPreset(); UI.refresh(); });
    $('plants').addEventListener('click', (e) => { const b = e.target.closest('[data-pl]'); if (!b || b.dataset.pl === J.settings.plants) return; J.settings.plants = b.dataset.pl; J.save(); UI.refresh(); J.rebuild(); });
    $('drift').addEventListener('click', () => { J.settings.drift = !J.settings.drift; J.save(); UI.refresh(); });
    $('hap').addEventListener('click', () => { J.settings.haptics = !J.settings.haptics; J.save(); UI.refresh(); if (J.settings.haptics) try { navigator.vibrate && navigator.vibrate(10); } catch (e) {} });

    // water
    for (const b of document.querySelectorAll('[data-pct]')) b.addEventListener('click', () => { J.startWaterChange(+b.dataset.pct); });
    const lv = $('level');
    lv.addEventListener('pointerdown', () => { levelDragging = true; });
    addEventListener('pointerup', () => { levelDragging = false; });
    lv.addEventListener('input', (e) => { levelDragging = true; J.setWaterTarget(+e.target.value); });
    lv.addEventListener('change', () => { levelDragging = false; });
    const hold = $('hold');
    const hOn = (e) => { e.preventDefault(); J.waterChange.auto = null; J.waterChange.hold = true; hold.classList.add('on'); };
    const hOff = () => { if (J.waterChange.hold) { J.waterChange.hold = false; J.waterChange.target = J.view.level; } hold.classList.remove('on'); };
    hold.addEventListener('pointerdown', hOn); hold.addEventListener('pointerup', hOff); hold.addEventListener('pointercancel', hOff); hold.addEventListener('pointerleave', hOff);
    hold.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') hOn(e); });
    hold.addEventListener('keyup', hOff);
    $('clar').addEventListener('input', (e) => { J.settings.clarity = +e.target.value; J.save(); });
    $('filt').addEventListener('input', (e) => { J.settings.filter = +e.target.value; J.save(); });
    $('bub').addEventListener('input', (e) => { J.settings.bubbles = +e.target.value; J.save(); });

    // moods
    const mw = $('moods');
    mw.innerHTML = J.MOOD_ORDER.map((m) => '<button class="chip" data-m="' + m + '"><i style="background:' + SW[m] + '"></i>' + J.MOOD_NAMES[m] + '</button>').join('');
    mw.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; J.settings.autoMood = false; J.setMood(b.dataset.m); UI.refresh(); });
    $('clock').addEventListener('click', () => { J.settings.autoMood = !J.settings.autoMood; if (J.settings.autoMood) J.setMood(J.moodForClock()); J.save(); UI.refresh(); });

    // settings
    $('quality').addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]'); if (!b || b.dataset.q === J.settings.quality) return;
      J.settings.quality = b.dataset.q; J.save(); UI.refresh(); J.rebuild();
    });
    // stillness: the corner brings the controls back
    $('corner').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setStill(false); });

    addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') return;
      if (e.key === 'Escape') { J.starlight.set(false); if (J.mode.still) setStill(false); showPanel(null); setFeed(false); J.mode.glass = false; J.glassMode(false); UI.refresh(); }
    });
    UI.refresh();
  };

  UI.touchedWater = () => { if (panel) showPanel(null); };

  const L = J.life;
  let school = 'gourami', selected = null;
  const members = () => L.stock.filter(f => f.sp === school);

  function portrait(canvas, sp, fish) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.scale(canvas.width / 144, canvas.height / 88);
    L.drawFish(g, {
      id: 1, spots: [], variant: 0, ...fish, S: L.SP[sp], sp,
      x: sp === 'betta' ? 94 : sp === 'guppy' ? 92 : sp === 'angel' ? 76 : 84, y: 42, Z: 0, yaw: 0, pitch: 0, amp: 0, bend: 0, fin: 1,
      ph: 0, gape: 0, len: ({angel: 52, betta: 68, discus: 82, guppy: 75})[sp] || 94,
    }, 0);
    g.restore();
  }

  function profile(sp, f) {
    school = sp;
    const list = members();
    selected = list.includes(f) ? f : list[0];
    const [latin, origin, size, zone, habits] = L.facts[sp];
    $('fishIdentity').textContent = selected ? L.label(selected) : '';
    $('fishTitle').textContent = L.names[sp];
    $('fishTitle').hidden = !!selected && !selected.record.name;
    $('latin').textContent = latin;
    $('origin').textContent = origin;
    $('adult').textContent = size;
    $('zone').textContent = zone;
    $('habits').textContent = habits;
    portrait($('portrait'), sp, selected);
    $('fishCount').textContent = list.length + ' in tank';
    $('addFish').disabled = L.stock.length >= L.limit;
    $('addFish').textContent = $('addFish').disabled ? 'Tank full' : '+ Add fish';
    $('individual').hidden = !selected;
    $('roster').replaceChildren(...list.map(o => new Option(L.label(o), o.id)));
    if (selected) {
      $('roster').value = selected.id;
      $('name').value = selected.record.name;
      $('removeFish').textContent = 'Remove';
    }
    showPanel('p-profile');
    refreshFish();
  }

  function countControl(id, label, single) {
    const form = $(id), key = id + 'Value';
    form.innerHTML = '<label for="' + key + '">' + label + '</label>' +
      '<button type="button" aria-label="Decrease ' + label + '">−</button>' +
      '<input required type="number" min="0" step="1" inputmode="numeric" id="' + key + '">' +
      '<button type="button" aria-label="Increase ' + label + '">+</button><button>Set</button>';
    const [minus, input, plus, apply] = form.elements;
    const status = document.createElement('div');
    status.className = 'countStatus';
    status.setAttribute('aria-live','polite');
    form.after(status);
    let current, max;
    function changed() {
      minus.disabled = +input.value <= 0;
      plus.disabled = +input.value >= max;
      apply.disabled = input.valueAsNumber === current;
      status.textContent = !input.validity.valid ? 'Enter a whole number from 0 to ' + max + '.' :
        (!single && max < L.limit ? (L.limit - max) + ' hidden fish stay in reserve.' : '');
    }
    minus.onclick = () => { input.stepDown(); changed(); };
    plus.onclick = () => { input.stepUp(); changed(); };
    input.oninput = changed;
    form.onsubmit = e => {
      e.preventDefault();
      L.setCount(single ? school : null, input.valueAsNumber);
      if (single) profile(school, selected);
      else refreshFish();
    };
    return () => {
      current = single ? members().length : L.fish.length;
      input.max = max = L.limit - L.stock.length + current;
      input.value = current;
      changed();
    };
  }

  let totalCount, speciesCount;
  function initFish() {
    totalCount = countControl('totalCount', 'Visible fish', false);
    speciesCount = countControl('speciesCount', 'School size', true);
    for (const sp of L.ORDER) {
      const b = document.createElement('button');
      b.dataset.sp = sp;
      b.setAttribute('aria-controls', 'p-profile');
      const pic = J.makeCanvas(144, 88);
      portrait(pic, sp, L.stock.find(f => f.sp === sp));
      const label = document.createElement('span');
      label.append(L.names[sp], document.createElement('small'));
      b.append(pic, label);
      b.addEventListener('click', () => profile(sp));
      $('species').append(b);
    }
    $('backFish').onclick = () => showPanel('p-fish');
    $('roster').onchange = e => profile(school, members().find(f => f.id === +e.target.value));
    $('name').oninput = e => {
      selected.record.name = e.target.value.trim();
      $('fishTitle').hidden = !selected.record.name;
      $('fishIdentity').textContent = $('roster').selectedOptions[0].textContent = L.label(selected);
      $('removeFish').textContent = 'Remove';
      L.saveStock();
    };
    $('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
    $('visibleFish').onclick = () => {
      const list = J.settings.species;
      L.selectSpecies(list.includes(school) ? list.filter(k => k !== school) : [...list, school]);
      J.save(); refreshFish();
    };
    $('addFish').onclick = () => {
      const f = L.addFish(school);
      if (f) {
        profile(school, f);
        $('name').scrollIntoView({block: 'nearest'});
      }
    };
    $('removeFish').onclick = e => {
      if (e.currentTarget.textContent === 'Remove') {
        e.currentTarget.textContent = 'Confirm removal';
        return;
      }
      const next = $('roster').selectedIndex;
      L.removeFish(selected);
      profile(school, members()[next]);
    };
    $('findFish').onclick = () => {
      L.selectSpecies([...J.settings.species, school]);
      J.save(); refreshFish(); showPanel(null);
      J.zoom.z = 1;
      const pt = L.toScreen(selected);
      L.touchFish(selected, pt.x, pt.y);
    };
    const details = $('nameTag');
    details.onpointerdown = e => details.setPointerCapture(e.pointerId);
    details.onclick = () => {
      const f = L.touched;
      if (f) profile(f.sp, f);
    };
    $('allFish').onclick = () => {
      L.selectSpecies(L.ORDER); J.save(); refreshFish();
    };
    for (const key of ['fishSize', 'proximity']) {
      $(key).addEventListener('input', e => {
        J.settings[key] = +e.target.value;
        J.save(); refreshFish();
      });
    }
  }

  UI.rebuilt = () => {
    if (panel === 'p-profile') profile(school, members().find(f => f.record.number === selected?.record.number));
    else refreshFish();
  };

  function refreshFish() {
    totalCount();
    if (panel === 'p-profile') speciesCount();
    const s = J.settings;
    $('fishSize').value = s.fishSize;
    $('proximity').value = s.proximity;
    $('sizeValue').value = s.fishSize.toFixed(1) + '×';
    $('nearValue').value = Math.round(s.proximity * 100) + '%';
    for (const b of $('species').children) {
      const selected = s.species.includes(b.dataset.sp);
      b.setAttribute('aria-pressed', selected);
      const count = L.stock.filter(f => f.sp === b.dataset.sp).length;
      b.querySelector('small').textContent = count + (selected ? ' in tank' : ' hidden');
    }
    if (panel === 'p-profile') {
      const visible = s.species.includes(school);
      $('visibleFish').textContent = visible ? 'Hide species' : 'Show species';
      $('visibleFish').disabled = visible && s.species.length === 1;
    }
  }

  function showPanel(id) {
    if (id && panel !== id) $(id).scrollTop = 0;
    panel = id;
    $('nameTag').style.display = panel ? 'none' : '';
    for (const p of document.querySelectorAll('.panel')) p.classList.toggle('open', p.id === id);
    for (const b of document.querySelectorAll('#bar [data-a]')) {
      const a = b.dataset.a, pid = { fish: 'p-fish', sound: 'p-sound', water: 'p-water', mood: 'p-mood', set: 'p-set' }[a];
      if (pid) { const active = pid === id || (a === 'fish' && id === 'p-profile'); b.classList.toggle('on', active); b.setAttribute('aria-expanded', active); }
      if (a === 'feed') b.classList.toggle('on', J.mode.feed);
    }
  }

  function act(a) {
    if (a === 'stars') {
      showPanel(null);
      setFeed(false);
      J.mode.glass = false;
      J.glassMode(false);
      J.starlight.set(!J.starlight.active);
      UI.refresh();
      return;
    }
    if (a !== 'full') J.starlight.set(false);
    if (a === 'fish') {
      J.mode.glass = false; J.glassMode(false); setFeed(false);
    }
    if (a === 'fish' || a === 'sound' || a === 'water' || a === 'mood' || a === 'set') {
      const id = 'p-' + a; showPanel(panel === id || (a === 'fish' && panel === 'p-profile') ? null : id);
      return;
    }
    if (a === 'feed') { const on = !J.mode.feed; setFeed(on); showPanel(on ? 'p-feed' : null); UI.refresh(); return; }
    showPanel(null);
    if (a === 'glass') { J.mode.glass = !J.mode.glass; if (J.mode.glass) setFeed(false); J.glassMode(J.mode.glass); }
    else if (a === 'still') setStill(true);
    else if (a === 'full') {
      const d = document, el = d.documentElement;
      try {
        if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => {}); }
      } catch (e) {}
    }
    UI.refresh();
  }

  function setFeed(on) {
    J.mode.feed = on;
    if (on) { J.mode.glass = false; J.glassMode(false); UI.feedUsed(); }
    UI.refresh();
  }
  UI.feedUsed = () => { clearTimeout(feedT); feedT = setTimeout(() => { J.mode.feed = false; UI.refresh(); }, 15000); };

  function setStill(on) {
    J.mode.still = on;
    document.body.classList.toggle('still', on);
    $('corner').classList.toggle('on', on);
    if (on) { const c = $('corner'); c.innerHTML = '<i></i>'; showPanel(null); setFeed(false); J.mode.glass = false; J.glassMode(false); }
    UI.refresh();
  }

  UI.refresh = () => {
    refreshFish();
    const s = J.settings, bar = $('bar');
    const snd = bar.querySelector('[data-a=sound]');
    snd.querySelector('.mute').style.display = J.audio.on ? 'none' : '';
    snd.querySelector('.w1').style.display = snd.querySelector('.w2').style.display = J.audio.on ? '' : 'none';
    bar.querySelector('[data-a=feed]').classList.toggle('on', J.mode.feed);
    bar.querySelector('[data-a=glass]').classList.toggle('on', J.mode.glass);
    $('snd').setAttribute('aria-checked', J.audio.on ? 'true' : 'false');
    $('hap').setAttribute('aria-checked', s.haptics ? 'true' : 'false');
    $('vol').value = s.volume;
    $('clar').value = s.clarity; $('filt').value = s.filter; $('bub').value = s.bubbles;
    $('clock').setAttribute('aria-checked', s.autoMood ? 'true' : 'false');
    for (const b of document.querySelectorAll('#moods [data-m]')) b.classList.toggle('on', b.dataset.m === s.mood);
    for (const b of document.querySelectorAll('#quality [data-q]')) b.classList.toggle('on', b.dataset.q === s.quality);
    $('amb').value = s.ambience; $('sfx').value = s.effects; $('blk').value = s.blackwater; $('bright').value = s.brightness;
    $('drift').setAttribute('aria-checked', s.drift ? 'true' : 'false');
    for (const b of document.querySelectorAll('#foods [data-f]')) b.classList.toggle('on', b.dataset.f === s.food);
    for (const b of document.querySelectorAll('#pop [data-p]')) b.classList.toggle('on', b.dataset.p === s.population);
    for (const b of document.querySelectorAll('#plants [data-pl]')) b.classList.toggle('on', b.dataset.pl === s.plants);
  };
  let lastClar = -1;
  UI.waterLevel = (v) => {
    if (!levelDragging) { const lv = $('level'); if (Math.abs(+lv.value - v) > 0.002) lv.value = v; }
    const c = J.settings.clarity; if (Math.abs(c - lastClar) > 0.01 && panel === 'p-water') { $('clar').value = c; lastClar = c; }
  };
})();
