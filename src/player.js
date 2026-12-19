// Mini vinyl overlay player.
// A round vinyl record sits in the bottom right corner on every page. Click it
// to open a small panel with the song, buttons, seek bar, and track list.
// The song, time played, playing state, and open state are saved in this
// browser so the music carries on across pages.
// The track list comes from content/music.json and is rendered by src/ui.js.

(function () {
  'use strict';

  var KEY = 'zay-player';
  var root = document.documentElement;
  var audio = document.getElementById('player-audio');
  var lists = document.querySelectorAll('[data-player-list]');
  if (!audio || !lists.length) return;

  var trackEls = lists[0].querySelectorAll('[data-track]');
  var tracks = [];
  for (var t = 0; t < trackEls.length; t++) {
    var el = trackEls[t];
    if (!el.getAttribute('data-src')) continue;
    tracks.push({
      src: el.getAttribute('data-src') || '',
      title: el.getAttribute('data-title') || 'untitled',
      artist: el.getAttribute('data-artist') || '',
      cover: el.getAttribute('data-cover') || '',
    });
  }
  if (!tracks.length) return;

  var index = 0;
  var open = false;
  var shuffle = false;
  var loop = false;
  var pendingTime = 0;
  var pendingPlay = false;
  var lastSaved = 0;

  var listEl = document.getElementById('player-track-list');
  var listToggle = document.querySelector('[data-player-tracks-toggle]');
  var vinyl = document.querySelector('[data-player-toggle]');

  function each(selector, fn) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) fn(nodes[i]);
  }

  function loadState() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!raw || typeof raw !== 'object') return;
      var saved = parseInt(raw.track, 10);
      if (isFinite(saved) && saved >= 0 && saved < tracks.length) index = saved;
      var time = Number(raw.time);
      if (isFinite(time) && time > 0) pendingTime = time;
      pendingPlay = raw.playing === true;
      open = raw.open === true;
      shuffle = raw.shuffle === true;
      loop = raw.loop === true;
    } catch (error) {}
  }

  function save() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          track: index,
          time: audio.currentTime || pendingTime || 0,
          playing: pendingPlay || !audio.paused,
          open: open,
          shuffle: shuffle,
          loop: loop,
        })
      );
      lastSaved = Date.now();
    } catch (error) {}
  }

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    seconds = Math.floor(seconds);
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    if (m >= 60) {
      var h = Math.floor(m / 60);
      m = m % 60;
      return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function syncTrack() {
    var track = tracks[index];
    each('[data-player-title]', function (node) {
      node.textContent = track.title;
    });
    each('[data-player-artist]', function (node) {
      node.textContent = track.artist;
      node.hidden = !track.artist;
    });
    each('[data-player-cover]', function (img) {
      if (track.cover) {
        if (img.getAttribute('src') !== track.cover) img.setAttribute('src', track.cover);
        img.hidden = false;
      } else {
        img.removeAttribute('src');
        img.hidden = true;
      }
    });
    each('[data-track]', function (button) {
      var on = parseInt(button.getAttribute('data-track'), 10) === index;
      button.classList.toggle('is-active', on);
      if (on) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function syncPlaying() {
    var playing = !audio.paused;
    root.classList.toggle('player-playing', playing);
    each('[data-player-play]', function (button) {
      button.setAttribute('aria-label', playing ? 'Pause song' : 'Play song');
      button.setAttribute('title', playing ? 'Pause song' : 'Play song');
      button.setAttribute('aria-pressed', playing ? 'true' : 'false');
    });
  }

  function syncTime() {
    var duration = audio.duration;
    var current = audio.currentTime || 0;
    var ratio =
      isFinite(duration) && duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
    each('[data-player-seek]', function (range) {
      if (document.activeElement !== range) range.value = String(Math.round(ratio * 1000));
    });
    each('[data-player-cur]', function (node) {
      node.textContent = formatTime(current);
    });
    each('[data-player-dur]', function (node) {
      node.textContent = isFinite(duration) && duration > 0 ? formatTime(duration) : '0:00';
    });
  }

  function syncModes() {
    each('[data-player-shuffle]', function (button) {
      button.setAttribute('aria-pressed', shuffle ? 'true' : 'false');
      button.setAttribute('title', shuffle ? 'Shuffle is on' : 'Shuffle songs');
      button.setAttribute('aria-label', shuffle ? 'Turn shuffle off' : 'Shuffle songs');
    });
    each('[data-player-loop]', function (button) {
      button.setAttribute('aria-pressed', loop ? 'true' : 'false');
      button.setAttribute('title', loop ? 'Loop is on' : 'Loop this song');
      button.setAttribute('aria-label', loop ? 'Turn loop off' : 'Loop this song');
    });
  }

  function randomIndex() {
    if (tracks.length < 2) return index;
    var pick = index;
    while (pick === index) pick = Math.floor(Math.random() * tracks.length);
    return pick;
  }

  function syncOpen() {
    root.classList.toggle('player-open', open);
    if (!vinyl) return;
    vinyl.setAttribute('aria-expanded', open ? 'true' : 'false');
    vinyl.setAttribute('aria-label', open ? 'Close music player' : 'Open music player');
    vinyl.setAttribute('title', open ? 'Close music player' : 'Open music player');
  }

  function applyPendingTime() {
    if (
      pendingTime > 0 &&
      isFinite(audio.duration) &&
      pendingTime < audio.duration - 0.25
    ) {
      try {
        audio.currentTime = pendingTime;
      } catch (error) {}
    }
    pendingTime = 0;
  }

  function startPlayback() {
    var started = audio.play();
    if (started && started.catch) {
      started.catch(function () {
        // The browser blocked sound until a click. Stay paused at the saved spot.
        pendingPlay = false;
        syncPlaying();
      });
    }
  }

  function selectTrack(nextIndex, startAt, autoplay) {
    index = ((nextIndex % tracks.length) + tracks.length) % tracks.length;
    pendingTime = startAt > 0 ? startAt : 0;
    pendingPlay = !!autoplay;
    audio.src = tracks[index].src;
    syncTrack();
    syncTime();
  }

  function togglePlay() {
    if (audio.paused) {
      if (!audio.getAttribute('src')) selectTrack(index, pendingTime || 0, true);
      else startPlayback();
    } else {
      audio.pause();
    }
  }

  function prevTrack() {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      syncTime();
      save();
    } else if (shuffle) {
      selectTrack(randomIndex(), 0, true);
    } else {
      selectTrack(index - 1, 0, true);
    }
  }

  function nextTrack() {
    selectTrack(shuffle ? randomIndex() : index + 1, 0, true);
  }

  function onSeek(range) {
    var duration = audio.duration;
    if (!isFinite(duration) || duration <= 0) return;
    var ratio = Number(range.value) / 1000;
    if (!isFinite(ratio)) return;
    audio.currentTime = Math.min(duration, Math.max(0, ratio * duration));
    syncTime();
    save();
  }

  function closeList() {
    if (!listEl) return;
    listEl.hidden = true;
    if (listToggle) listToggle.setAttribute('aria-expanded', 'false');
  }

  function toggleList() {
    if (!listEl) return;
    var show = listEl.hidden;
    listEl.hidden = !show;
    if (listToggle) listToggle.setAttribute('aria-expanded', show ? 'true' : 'false');
  }

  function setOpen(next) {
    open = !!next;
    if (!open) closeList();
    syncOpen();
    save();
  }

  /* ---------- audio events ---------- */

  audio.addEventListener('loadedmetadata', function () {
    applyPendingTime();
    syncTime();
    if (pendingPlay) startPlayback();
  });

  audio.addEventListener('durationchange', syncTime);

  audio.addEventListener('play', function () {
    pendingPlay = false;
    syncPlaying();
    save();
  });

  audio.addEventListener('pause', function () {
    syncPlaying();
    save();
  });

  audio.addEventListener('ended', function () {
    // Loop plays the same song again. Shuffle picks a random song.
    // After the last song, go back to the first one.
    if (loop) {
      try {
        audio.currentTime = 0;
      } catch (error) {}
      startPlayback();
      syncTime();
    } else {
      nextTrack();
    }
  });

  audio.addEventListener('timeupdate', function () {
    syncTime();
    if (Date.now() - lastSaved > 1000) save();
  });

  audio.addEventListener('error', function () {
    pendingPlay = false;
    syncPlaying();
  });

  /* ---------- clicks and input ---------- */

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest('[data-player-toggle]')) {
      setOpen(!open);
      return;
    }
    if (target.closest('[data-player-play]')) {
      togglePlay();
      return;
    }
    if (target.closest('[data-player-prev]')) {
      prevTrack();
      return;
    }
    if (target.closest('[data-player-next]')) {
      nextTrack();
      return;
    }
    if (target.closest('[data-player-shuffle]')) {
      shuffle = !shuffle;
      syncModes();
      save();
      return;
    }
    if (target.closest('[data-player-loop]')) {
      loop = !loop;
      syncModes();
      save();
      return;
    }
    if (target.closest('[data-player-tracks-toggle]')) {
      toggleList();
      return;
    }

    var trackBtn = target.closest('[data-track]');
    if (trackBtn) {
      var n = parseInt(trackBtn.getAttribute('data-track'), 10);
      if (isFinite(n) && n >= 0 && n < tracks.length) {
        closeList();
        if (n === index && audio.getAttribute('src')) {
          pendingTime = 0;
          if (audio.currentTime > 0) {
            try {
              audio.currentTime = 0;
            } catch (error) {}
          }
          startPlayback();
          syncTime();
        } else {
          selectTrack(n, 0, true);
        }
        save();
      }
    }
  });

  each('[data-player-seek]', function (range) {
    range.addEventListener('input', function () {
      onSeek(range);
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' && event.keyCode !== 27) return;
    if (listEl && !listEl.hidden) closeList();
    else if (open) setOpen(false);
  });

  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') save();
  });

  /* ---------- start ---------- */

  loadState();
  syncOpen();
  syncModes();
  selectTrack(index, pendingTime, pendingPlay);
  syncPlaying();
  syncTime();
})();
