// Shows the post buttons only when this browser has a token for the shared repo.
// Visitors without a token do not see the post icon or footer link.
// This only hides the buttons. The GitHub token is what protects the repo.

(function () {
  'use strict';

  var TOKEN_KEY = 'zay-compose-token';
  var root = document.querySelector('[data-compose]');
  var REPO = (root && root.getAttribute('data-repo')) || 'dragon-archives/dragon-archives';
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-collab-link]'));

  function storedToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (error) {
      return '';
    }
  }

  function show(on) {
    links.forEach(function (el) {
      el.hidden = !on;
    });
  }

  function check() {
    var token = storedToken();
    if (!token) {
      show(false);
      return;
    }
    fetch('https://api.github.com/repos/' + REPO, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: 'Bearer ' + token,
      },
    })
      .then(function (res) {
        if (storedToken() !== token) return;
        show(res.ok);
      })
      .catch(function () {
        if (storedToken() === token) show(false);
      });
  }

  // The compose page calls this after connect or disconnect.
  window.zayShowPostLinks = function (on) {
    show(!!on);
  };

  window.addEventListener('storage', function (event) {
    if (event.key === TOKEN_KEY) check();
  });
  window.addEventListener('pageshow', function () {
    check();
  });

  check();
})();
