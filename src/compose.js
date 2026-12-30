// Post composer on /compose/: writes a post to the GitHub repo with the
// GitHub API, so the normal GitHub Action rebuilds and deploys the site.
// The GitHub token stays in this browser's localStorage. No dependencies.

(function () {
  'use strict';

  var root = document.querySelector('[data-compose]');
  if (!root) return;

  var REPO = root.getAttribute('data-repo') || '';
  var BRANCH = root.getAttribute('data-branch') || 'main';
  var TOKEN_KEY = 'zay-compose-token';
  var USER_KEY = 'zay-compose-user';
  var DRAFT_PREFIX = 'zay-compose-draft:';
  var DRAFT_LAST_KEY = 'zay-compose-draft-last';
  var MONTHS = [
    'jan', 'feb', 'mar', 'apr', 'may', 'jun',
    'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
  ];

  function byId(id) {
    return document.getElementById(id);
  }

  var gate = root.querySelector('[data-compose-gate]');
  var editor = root.querySelector('[data-compose-editor]');
  var tokenInput = byId('compose-token');
  var connectBtn = root.querySelector('[data-compose-connect]');
  var gateMsg = root.querySelector('[data-compose-msg]');
  var userEl = root.querySelector('[data-compose-user]');
  var disconnectBtn = root.querySelector('[data-compose-disconnect]');
  var form = root.querySelector('[data-compose-form]');
  var formMsg = root.querySelector('[data-compose-form-msg]');
  var publishBtn = root.querySelector('[data-compose-publish]');
  var preview = root.querySelector('[data-compose-preview]');
  var dateInput = byId('compose-date');
  var titleInput = byId('compose-title');
  var textInput = byId('compose-text');
  var textLabel = root.querySelector('[data-compose-text-label]');
  var sourceInput = byId('compose-source');
  var ficSelect = byId('compose-fic');
  var noteInput = byId('compose-note');
  var imageInput = byId('compose-image');
  var altInput = byId('compose-alt');
  var captionInput = byId('compose-caption');
  var fanartCheck = byId('compose-fanart');
  var pinCheck = byId('compose-pin');
  var tagsInput = byId('compose-tags');
  var typeButtons = Array.prototype.slice.call(root.querySelectorAll('[data-post-type]'));
  var forEls = Array.prototype.slice.call(root.querySelectorAll('[data-for]'));
  var modeButtons = Array.prototype.slice.call(root.querySelectorAll('[data-post-mode]'));
  var modeBodies = Array.prototype.slice.call(root.querySelectorAll('[data-mode-body]'));
  var storySelect = byId('compose-story');
  var storyEls = Array.prototype.slice.call(root.querySelectorAll('[data-story]'));
  var storyTitleInput = byId('compose-story-title');
  var storySummaryInput = byId('compose-story-summary');
  var storyStatusSelect = byId('compose-story-status');
  var storyTagsInput = byId('compose-story-tags');
  var storyWattpadInput = byId('compose-story-wattpad');
  var storyCoverInput = byId('compose-story-cover');
  var storyDetailsEl = root.querySelector('[data-story-details]');
  var chapterFieldEls = Array.prototype.slice.call(root.querySelectorAll('[data-chapter-fields]'));
  var storyEditHint = root.querySelector('[data-story-edit-hint]');
  var coverKeepHint = root.querySelector('[data-cover-keep]');
  var chapterTitleInput = byId('compose-chapter-title');
  var chapterTextInput = byId('compose-chapter-text');
  var chapterPhotoInput = byId('compose-chapter-photo');
  var chapterPhotoNote = root.querySelector('[data-chapter-photo-note]');
  var modesFieldset = root.querySelector('[data-compose-modes]');
  var editingBanner = root.querySelector('[data-compose-editing]');
  var editingLabel = root.querySelector('[data-compose-editing-label]');
  var cancelEditBtn = root.querySelector('[data-compose-cancel-edit]');
  var draftBar = root.querySelector('[data-compose-draft]');
  var draftStatus = root.querySelector('[data-compose-draft-status]');
  var draftDiscardBtn = root.querySelector('[data-compose-draft-discard]');
  var draftsPanel = root.querySelector('[data-compose-drafts]');
  var draftsList = root.querySelector('[data-compose-drafts-list]');
  var draftsCount = root.querySelector('[data-compose-drafts-count]');
  var publishRow = root.querySelector('[data-compose-publish-row]');
  var manageKindButtons = Array.prototype.slice.call(root.querySelectorAll('[data-manage-kind]'));
  var manageBodies = Array.prototype.slice.call(root.querySelectorAll('[data-manage-body]'));
  var managePostSelect = byId('compose-manage-post');
  var manageStorySelect = byId('compose-manage-story');
  var manageChapterSelect = byId('compose-manage-chapter');
  var manageFicSelect = byId('compose-manage-fic');
  var editStoryBtn = root.querySelector('[data-manage-edit-story]');
  var editPostBtn = root.querySelector('[data-manage-edit-post]');
  var deletePostBtn = root.querySelector('[data-manage-delete-post]');
  var editChapterBtn = root.querySelector('[data-manage-edit-chapter]');
  var deleteChapterBtn = root.querySelector('[data-manage-delete-chapter]');
  var ocNameInput = byId('compose-oc-name');
  var ocFieldInputs = Array.prototype.slice.call(root.querySelectorAll('[data-oc-field]'));
  var OC_TEXT_TEMPLATE =
    '## Appearance\n\n## Personality\n\n## History\n\n## Relationships\n\n## Trivia\n';
  var TEAM_TEXT_TEMPLATE = '## History\n\n## Relationships\n\n## Trivia\n';
  var MISC_TEXT_TEMPLATE = '## Info\n\n## History\n\n## Usage\n\n## Trivia\n';
  var miscNameInput = byId('compose-misc-name');
  var miscCategorySelect = byId('compose-misc-category');
  var miscCategoryOther = byId('compose-misc-category-other');
  var miscSourceSelect = byId('compose-misc-source');
  var miscSourceOther = byId('compose-misc-source-other');
  var miscColorInput = byId('compose-misc-color');
  var miscShortInput = byId('compose-misc-short');
  var miscTagsInput = byId('compose-misc-tags');
  var miscImageInput = byId('compose-misc-image');
  var miscGalleryInput = byId('compose-misc-gallery');
  var miscTextInput = byId('compose-misc-text');
  var manageMiscSelect = byId('compose-manage-misc');
  var editMiscBtn = root.querySelector('[data-manage-edit-misc]');
  var deleteMiscBtn = root.querySelector('[data-manage-delete-misc]');
  var ocStorySelect = byId('compose-oc-story');
  var ocStoryOtherInput = byId('compose-oc-story-other');
  var ocKindSelect = byId('compose-oc-kind');
  var ocKindOtherInput = byId('compose-oc-kind-other');
  var ocCreatorSelect = byId('compose-oc-creator');
  var ocCreatorOtherInput = byId('compose-oc-creator-other');
  var ocColorInput = byId('compose-oc-color');
  var ocShortInput = byId('compose-oc-short');
  var ocTagsInput = byId('compose-oc-tags');
  var ocPortraitInput = byId('compose-oc-portrait');
  var ocTextInput = byId('compose-oc-text');
  var artistSelect = byId('compose-artist');
  var artistOtherInput = byId('compose-artist-other');
  var ocArtistSelect = byId('compose-oc-artist');
  var ocArtistOtherInput = byId('compose-oc-artist-other');
  var ocGalleryInput = byId('compose-oc-gallery-files');
  var ocGalleryPostSelect = byId('compose-oc-gallery-post');
  var ocGalleryAddBtn = root.querySelector('[data-oc-gallery-add]');
  var ocGalleryList = root.querySelector('[data-oc-gallery-list]');
  var ocGalleryNote = root.querySelector('[data-oc-gallery-note]');
  var ocMoveBodies = {
    hissatsu: root.querySelector('[data-oc-move-body="hissatsu"]'),
    gimmicks: root.querySelector('[data-oc-move-body="gimmicks"]'),
  };
  var ocMoveAddButtons = Array.prototype.slice.call(root.querySelectorAll('[data-oc-move-add]'));
  var ocMoveTemplates = {
    hissatsu: byId('oc-hissatsu-row-template'),
    gimmicks: byId('oc-gimmick-row-template'),
  };
  var ocErrorFields = {
    name: ocNameInput,
    kind: ocKindSelect,
    creator: ocCreatorSelect,
    story: ocStorySelect,
    color: ocColorInput,
  };
  var ocErrorEls = {};
  Array.prototype.slice.call(root.querySelectorAll('[data-oc-error]')).forEach(function (el) {
    ocErrorEls[el.getAttribute('data-oc-error')] = el;
  });
  var manageOcSelect = byId('compose-manage-oc');
  var editOcBtn = root.querySelector('[data-manage-edit-oc]');
  var deleteOcBtn = root.querySelector('[data-manage-delete-oc]');
  var manageTeamSelect = byId('compose-manage-team');
  var editTeamBtn = root.querySelector('[data-manage-edit-team]');
  var deleteTeamBtn = root.querySelector('[data-manage-delete-team]');
  var teamNameInput = byId('compose-team-name');
  var teamStorySelect = byId('compose-team-story');
  var teamStoryOther = byId('compose-team-story-other');
  var teamTacticsSelect = byId('compose-team-tactics');
  var teamTacticsOther = byId('compose-team-tactics-other');
  var teamCoachSelect = byId('compose-team-coach');
  var teamCoachOther = byId('compose-team-coach-other');
  var teamCaptainSelect = byId('compose-team-captain');
  var teamMemberSelect = byId('compose-team-member');
  var teamMemberOther = byId('compose-team-member-other');
  var teamMemberPosition = byId('compose-team-member-position');
  var teamMemberElement = byId('compose-team-member-element');
  var teamMemberPictureInput = byId('compose-team-member-picture');
  var teamMemberPictureNote = root.querySelector('[data-team-member-picture-note]');
  var teamMemberPictureClear = root.querySelector('[data-team-member-picture-clear]');
  var teamMemberOtherFields = root.querySelector('[data-team-member-other-fields]');
  var teamMemberAddBtn = root.querySelector('[data-team-member-add]');
  var teamMembersList = root.querySelector('[data-team-members-list]');
  var teamLogoInput = byId('compose-team-logo');
  var teamLogoNote = root.querySelector('[data-team-logo-note]');
  var teamLogoList = root.querySelector('[data-team-logo-list]');
  var teamFormationSelect = byId('compose-team-formation');
  var teamFormationName = byId('compose-team-formation-name');
  var teamFormationOf = byId('compose-team-formation-of');
  var teamFormationDf = byId('compose-team-formation-df');
  var teamFormationDesc = byId('compose-team-formation-desc');
  var teamFormationImageInput = byId('compose-team-formation-image');
  var teamFormationImageNote = root.querySelector('[data-team-formation-image-note]');
  var teamFormationImageClear = root.querySelector('[data-team-formation-image-clear]');
  var teamFormationAddBtn = root.querySelector('[data-team-formation-add]');
  var teamFormationsList = root.querySelector('[data-team-formations-list]');
  var teamTacticName = byId('compose-team-tactic-name');
  var teamTacticDesc = byId('compose-team-tactic-desc');
  var teamTacticImageInput = byId('compose-team-tactic-image');
  var teamTacticImageNote = root.querySelector('[data-team-tactic-image-note]');
  var teamTacticImageClear = root.querySelector('[data-team-tactic-image-clear]');
  var teamTacticAddBtn = root.querySelector('[data-team-tactic-add]');
  var teamTacticsList = root.querySelector('[data-team-tactics-list]');
  var teamKitInput = byId('compose-team-kit');
  var teamKitNote = root.querySelector('[data-team-kit-note]');
  var teamKitList = root.querySelector('[data-team-kit-list]');
  var teamDetailsInput = byId('compose-team-details');
  var teamOcs = [];
  try {
    teamOcs = JSON.parse((byId('compose-ocs') || {}).textContent || '[]');
    if (!Array.isArray(teamOcs)) teamOcs = [];
  } catch (error) {
    teamOcs = [];
  }
  var fics = [];
  try {
    fics = JSON.parse((byId('compose-fics') || {}).textContent || '[]');
    if (!Array.isArray(fics)) fics = [];
  } catch (error) {
    fics = [];
  }

  var state = {
    mode: 'post',
    type: 'text',
    token: '',
    user: '',
    images: [],
    imagesBusy: 0,
    imageRun: 0,
    cover: null,
    coverUrl: '',
    coverBusy: false,
    coverRun: 0,
    portrait: null,
    portraitUrl: '',
    portraitBusy: false,
    portraitRun: 0,
    gallery: [],
    galleryBusy: 0,
    gallerySeq: 0,
    galleryPosts: null,
    galleryPostsLoading: false,
    misc: {
      image: null,
      imageUrl: '',
      imageBusy: false,
      imageRun: 0,
      gallery: [],
      galleryBusy: 0,
      gallerySeq: 0,
    },
    ocMoves: { hissatsu: [], gimmicks: [] },
    ocMovesSeq: 0,
    ocMovesBusy: 0,
    team: {
      members: [],
      formations: [],
      tacticItems: [],
      logo: null,
      logoBusy: 0,
      pendingImages: 0,
      formationImage: null,
      tacticImage: null,
      memberImage: null,
      kit: [],
      kitBusy: 0,
      kitRun: 0,
      seq: 0,
    },
    chapterPhotoPreviews: {},
    chapterPhotoBusy: false,
    chapterPhotoRun: 0,
    chapterCursor: null,
    publishing: false,
    loadingEdit: false,
    manageKind: 'post',
    managePosts: null,
    manageChapters: null,
    manageOcs: null,
    manageMisc: null,
    manageTeams: null,
    pendingDelete: '',
    editing: null,
    draftDirty: false,
    draftBooted: false,
  };

  /* ---------- storage ---------- */

  function getStored(key) {
    try {
      return localStorage.getItem(key) || '';
    } catch (error) {
      return '';
    }
  }

  function setStored(key, value) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch (error) {
      /* storage can be blocked; the post still works for this visit */
    }
  }

  /* ---------- text drafts (images are not saved) ---------- */

  var draftTimer = null;
  var draftSuspended = false;

  function trimText(value) {
    return String(value == null ? '' : value).trim();
  }

  function currentDraftKey() {
    if (state.mode === 'manage') return '';
    if (state.mode === 'post') {
      if (state.editing && state.editing.kind === 'post') return 'edit-post:' + state.editing.path;
      return 'post';
    }
    if (state.mode === 'story') {
      if (state.editing && state.editing.kind === 'chapter') return 'edit-chapter:' + state.editing.path;
      if (state.editing && state.editing.kind === 'story') return 'edit-story:' + state.editing.path;
      return 'story';
    }
    if (state.mode === 'oc') {
      if (state.editing && state.editing.kind === 'oc') return 'edit-oc:' + state.editing.path;
      return 'oc';
    }
    return '';
  }

  function draftHasImages() {
    if (state.images && state.images.length) return true;
    if (state.cover || state.portrait) return true;
    if (state.galleryBusy) return true;
    if (state.gallery && state.gallery.length) return true;
    if (state.ocMovesBusy) return true;
    if (ocGalleryInput && ocGalleryInput.files && ocGalleryInput.files.length) return true;
    if (state.chapterPhotoBusy) return true;
    if (imageInput && imageInput.files && imageInput.files.length) return true;
    if (storyCoverInput && storyCoverInput.files && storyCoverInput.files.length) return true;
    if (ocPortraitInput && ocPortraitInput.files && ocPortraitInput.files.length) return true;
    return false;
  }

  function collectDraftFields() {
    if (state.mode === 'post') {
      return {
        mode: 'post',
        type: state.type,
        date: dateInput ? dateInput.value : '',
        title: titleInput ? titleInput.value : '',
        text: textInput ? textInput.value : '',
        source: sourceInput ? sourceInput.value : '',
        fic: ficSelect ? ficSelect.value : '',
        note: noteInput ? noteInput.value : '',
        alt: altInput ? altInput.value : '',
        caption: captionInput ? captionInput.value : '',
        fanart: !!(fanartCheck && fanartCheck.checked),
        pin: !!(pinCheck && pinCheck.checked),
        artist: artistSelect ? artistSelect.value : '',
        artistOther: artistOtherInput ? artistOtherInput.value : '',
        tags: tagsInput ? tagsInput.value : '',
      };
    }
    if (state.mode === 'story') {
      var editingStory = !!(state.editing && state.editing.kind === 'story');
      var showDetails = editingStory || (!state.editing && isNewStory());
      var showChapter = !editingStory;
      return {
        mode: 'story',
        story: storySelect ? storySelect.value : '',
        storyTitle: showDetails && storyTitleInput ? storyTitleInput.value : '',
        storySummary: showDetails && storySummaryInput ? storySummaryInput.value : '',
        storyStatus: showDetails && storyStatusSelect ? storyStatusSelect.value : 'ongoing',
        storyTags: showDetails && storyTagsInput ? storyTagsInput.value : '',
        storyWattpad: showDetails && storyWattpadInput ? storyWattpadInput.value : '',
        chapterTitle: showChapter && chapterTitleInput ? chapterTitleInput.value : '',
        chapterText: showChapter && chapterTextInput ? chapterTextInput.value : '',
      };
    }
    if (state.mode === 'oc') {
      var profile = {};
      ocFieldInputs.forEach(function (el) {
        profile[el.getAttribute('data-oc-field')] = ocFieldValue(el) || '';
      });
      return {
        mode: 'oc',
        name: ocNameInput ? ocNameInput.value : '',
        profile: profile,
        story: ocStorySelect ? ocStorySelect.value : '',
        storyOther: ocStoryOtherInput ? ocStoryOtherInput.value : '',
        kind: ocKindSelect ? ocKindSelect.value : '',
        kindOther: ocKindOtherInput ? ocKindOtherInput.value : '',
        creator: ocCreatorSelect ? ocCreatorSelect.value : '',
        creatorOther: ocCreatorOtherInput ? ocCreatorOtherInput.value : '',
        color: ocColorInput ? ocColorInput.value : '',
        short: ocShortInput ? ocShortInput.value : '',
        tags: ocTagsInput ? ocTagsInput.value : '',
        text: ocTextInput ? ocTextInput.value : '',
        artist: ocArtistSelect ? ocArtistSelect.value : '',
        artistOther: ocArtistOtherInput ? ocArtistOtherInput.value : '',
        gallery: ocGallerySlugList(),
        hissatsu: ocMovesDraftList('hissatsu'),
        gimmicks: ocMovesDraftList('gimmicks'),
      };
    }
    return null;
  }

  function hasMeaningfulDraft(fields) {
    if (!fields || typeof fields !== 'object') return false;
    if (fields.mode === 'post') {
      return !!(
        trimText(fields.title) ||
        trimText(fields.text) ||
        trimText(fields.source) ||
        trimText(fields.note) ||
        trimText(fields.alt) ||
        trimText(fields.caption) ||
        trimText(fields.tags) ||
        trimText(fields.artist) ||
        trimText(fields.artistOther) ||
        fields.fanart ||
        fields.pin
      );
    }
    if (fields.mode === 'story') {
      return !!(
        trimText(fields.storyTitle) ||
        trimText(fields.storySummary) ||
        trimText(fields.storyTags) ||
        trimText(fields.storyWattpad) ||
        trimText(fields.chapterTitle) ||
        trimText(fields.chapterText)
      );
    }
    if (fields.mode === 'oc') {
      if (
        trimText(fields.name) ||
        trimText(fields.kind) ||
        trimText(fields.kindOther) ||
        trimText(fields.creator) ||
        trimText(fields.creatorOther) ||
        trimText(fields.story) ||
        trimText(fields.storyOther) ||
        trimText(fields.color) ||
        trimText(fields.short) ||
        trimText(fields.tags) ||
        trimText(fields.artist) ||
        trimText(fields.artistOther) ||
        (Array.isArray(fields.gallery) && fields.gallery.length) ||
        (Array.isArray(fields.hissatsu) && fields.hissatsu.length) ||
        (Array.isArray(fields.gimmicks) && fields.gimmicks.length)
      ) {
        return true;
      }
      var profile = fields.profile || {};
      if (
        Object.keys(profile).some(function (key) {
          return !!trimText(profile[key]);
        })
      ) {
        return true;
      }
      return !!(trimText(fields.text) && trimText(fields.text) !== trimText(OC_TEXT_TEMPLATE));
    }
    return false;
  }

  function readDraft(key) {
    if (!key) return null;
    try {
      var raw = localStorage.getItem(DRAFT_PREFIX + key);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || !data.fields || typeof data.fields !== 'object') return null;
      return data;
    } catch (error) {
      return null;
    }
  }

  function removeDraftKey(key) {
    if (!key) return;
    try {
      localStorage.removeItem(DRAFT_PREFIX + key);
    } catch (error) {
      /* storage can be blocked */
    }
    if (getStored(DRAFT_LAST_KEY) === key) setStored(DRAFT_LAST_KEY, '');
  }

  function setDraftBar(message, kind, canDiscard) {
    if (!draftBar) return;
    if (draftStatus) draftStatus.textContent = message || '';
    draftBar.hidden = !message;
    draftBar.classList.toggle('is-error', kind === 'error');
    if (draftDiscardBtn) draftDiscardBtn.hidden = !(message && canDiscard);
  }

  function writeDraft(key, fields, savedAt) {
    var payload = {
      savedAt: savedAt || Date.now(),
      fields: fields,
      hadImages: draftHasImages(),
    };
    try {
      localStorage.setItem(DRAFT_PREFIX + key, JSON.stringify(payload));
      setStored(DRAFT_LAST_KEY, key);
      return payload;
    } catch (error) {
      return null;
    }
  }

  function saveCurrentDraft() {
    if (draftSuspended) return;
    if (editor && editor.hidden) return;
    var key = currentDraftKey();
    if (!key) return;
    var fields = collectDraftFields();
    if (!hasMeaningfulDraft(fields)) {
      removeDraftKey(key);
      setDraftBar('', '', false);
      renderDraftsList();
      return;
    }
    var payload = writeDraft(key, fields, Date.now());
    if (payload) {
      setDraftBar('draft saved in this browser', '', true);
    } else {
      setDraftBar('could not save the draft in this browser', 'error', false);
    }
    renderDraftsList();
  }

  function queueDraftSave() {
    if (draftSuspended) return;
    state.draftDirty = true;
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      draftTimer = null;
      saveCurrentDraft();
    }, 300);
  }

  function flushDraftSave() {
    if (draftTimer) {
      clearTimeout(draftTimer);
      draftTimer = null;
    }
    if (state.draftDirty) saveCurrentDraft();
  }

  function clearCurrentDraft() {
    if (draftTimer) {
      clearTimeout(draftTimer);
      draftTimer = null;
    }
    state.draftDirty = false;
    var key = currentDraftKey();
    if (key) removeDraftKey(key);
    setDraftBar('', '', false);
    renderDraftsList();
  }

  function setDraftValue(el, value) {
    if (el) el.value = typeof value === 'string' ? value : '';
  }

  function applyDraftFields(fields) {
    if (!fields || typeof fields !== 'object') return;
    if (fields.mode === 'post') {
      if (state.mode !== 'post') setMode('post');
      setType(['text', 'quote', 'image', 'fic'].indexOf(fields.type) === -1 ? 'text' : fields.type);
      if (dateInput && typeof fields.date === 'string' && fields.date) dateInput.value = fields.date;
      setDraftValue(titleInput, fields.title);
      setDraftValue(textInput, fields.text);
      setDraftValue(sourceInput, fields.source);
      setDraftValue(noteInput, fields.note);
      setDraftValue(altInput, fields.alt);
      setDraftValue(captionInput, fields.caption);
      if (artistSelect) {
        var draftArtist = typeof fields.artist === 'string' ? fields.artist : '';
        artistSelect.value =
          draftArtist === 'Rue' || draftArtist === 'Crisis' || draftArtist === '__other'
            ? draftArtist
            : '';
      }
      setDraftValue(artistOtherInput, fields.artistOther);
      syncArtistOther();
      setDraftValue(tagsInput, fields.tags);
      if (ficSelect && typeof fields.fic === 'string') {
        ficSelect.value = fields.fic;
        if (ficSelect.value !== fields.fic) ficSelect.value = '';
      }
      if (fanartCheck) fanartCheck.checked = !!fields.fanart;
      if (pinCheck) pinCheck.checked = !!fields.pin;
    } else if (fields.mode === 'story') {
      if (state.mode !== 'story') setMode('story');
      if (!state.editing && storySelect && typeof fields.story === 'string' && fields.story) {
        storySelect.value = fields.story;
        if (storySelect.value !== fields.story) {
          storySelect.value = findFic(fields.story) ? fields.story : '__new';
        }
      }
      var editingStory = !!(state.editing && state.editing.kind === 'story');
      var showDetails = editingStory || (!state.editing && isNewStory());
      var showChapter = !editingStory;
      if (showDetails) {
        setDraftValue(storyTitleInput, fields.storyTitle);
        setDraftValue(storySummaryInput, fields.storySummary);
        if (storyStatusSelect) {
          storyStatusSelect.value =
            ['ongoing', 'complete', 'hiatus'].indexOf(fields.storyStatus) === -1
              ? 'ongoing'
              : fields.storyStatus;
        }
        setDraftValue(storyTagsInput, fields.storyTags);
        setDraftValue(storyWattpadInput, fields.storyWattpad);
      }
      if (showChapter) {
        setDraftValue(chapterTitleInput, fields.chapterTitle);
        setDraftValue(chapterTextInput, fields.chapterText);
      }
      syncStoryFields();
    } else if (fields.mode === 'oc') {
      if (state.mode !== 'oc') setMode('oc');
      setDraftValue(ocNameInput, fields.name);
      var profile = fields.profile || {};
      ocFieldInputs.forEach(function (el) {
        var key = el.getAttribute('data-oc-field');
        fillOcField(el, typeof profile[key] === 'string' ? profile[key] : '');
      });
      restoreOcRequiredSelect(ocStorySelect, ocStoryOtherInput, fields.story, fields.storyOther);
      restoreOcRequiredSelect(ocKindSelect, ocKindOtherInput, fields.kind, fields.kindOther);
      restoreOcRequiredSelect(ocCreatorSelect, ocCreatorOtherInput, fields.creator, fields.creatorOther);
      setDraftValue(ocColorInput, fields.color);
      setDraftValue(ocShortInput, fields.short);
      setDraftValue(ocTagsInput, fields.tags);
      setDraftValue(ocTextInput, fields.text);
      if (ocArtistSelect) {
        var draftOcArtist = typeof fields.artist === 'string' ? fields.artist : '';
        ocArtistSelect.value =
          draftOcArtist === 'Rue' || draftOcArtist === 'Crisis' || draftOcArtist === '__other'
            ? draftOcArtist
            : '';
      }
      setDraftValue(ocArtistOtherInput, fields.artistOther);
      syncOcArtistOther();
      if (Array.isArray(fields.gallery)) {
        clearOcGallery();
        fields.gallery.forEach(function (slug) {
          if (typeof slug === 'string' && slug) {
            state.gallery.push({ id: nextGalleryId(), kind: 'post', slug: slug, url: '', title: '' });
          }
        });
        if (state.gallery.length) loadGalleryPosts();
        syncOcGallery();
      }
      if (Array.isArray(fields.hissatsu) || Array.isArray(fields.gimmicks)) {
        fillOcMovesFromData({ hissatsu: fields.hissatsu, gimmicks: fields.gimmicks });
      }
    }
    updatePreview();
  }

  function showRestoredDraft(payload) {
    var fields = payload && payload.fields ? payload.fields : {};
    var needsImages =
      !!(payload && payload.hadImages) ||
      (!state.editing && fields.mode === 'post' && fields.type === 'image');
    var message = 'draft restored from this browser.';
    if (needsImages) message += ' pick your image files again before publishing.';
    setDraftBar(message, '', true);
  }

  function restoreDraftForCurrentMode() {
    state.draftDirty = false;
    var key = currentDraftKey();
    if (!key || key.indexOf('edit-') === 0) {
      setDraftBar('', '', false);
      renderDraftsList();
      return false;
    }
    var payload = readDraft(key);
    if (!payload || !hasMeaningfulDraft(payload.fields)) {
      setDraftBar('', '', false);
      renderDraftsList();
      return false;
    }
    draftSuspended = true;
    try {
      applyDraftFields(payload.fields);
    } finally {
      draftSuspended = false;
    }
    state.draftDirty = false;
    setStored(DRAFT_LAST_KEY, key);
    showRestoredDraft(payload);
    renderDraftsList();
    return true;
  }

  function restoreBootDraft() {
    var lastKey = getStored(DRAFT_LAST_KEY);
    if (['post', 'story', 'oc'].indexOf(lastKey) === -1) return false;
    var payload = readDraft(lastKey);
    if (!payload || payload.fields.mode !== lastKey || !hasMeaningfulDraft(payload.fields)) return false;
    draftSuspended = true;
    try {
      if (lastKey === 'post') setMode('post');
      else if (lastKey === 'story') setMode('story');
      else setMode('oc');
      applyDraftFields(payload.fields);
    } finally {
      draftSuspended = false;
    }
    showRestoredDraft(payload);
    return true;
  }

  function restoreEditDraft(key) {
    state.draftDirty = false;
    if (!key || key.indexOf('edit-') !== 0) return;
    var payload = readDraft(key);
    if (!payload || !hasMeaningfulDraft(payload.fields)) {
      setDraftBar('', '', false);
      renderDraftsList();
      return;
    }
    draftSuspended = true;
    try {
      applyDraftFields(payload.fields);
    } finally {
      draftSuspended = false;
    }
    state.draftDirty = false;
    showRestoredDraft(payload);
    renderDraftsList();
  }

  function discardCurrentDraft() {
    var key = currentDraftKey();
    if (!key) return;
    if (window.confirm && !window.confirm('Discard this draft? This removes the saved text in this browser.')) {
      return;
    }
    if (state.editing) {
      cancelEdit();
    } else {
      if (draftTimer) {
        clearTimeout(draftTimer);
        draftTimer = null;
      }
      state.draftDirty = false;
      draftSuspended = true;
      try {
        removeDraftKey(key);
        resetForm();
        if (dateInput) dateInput.value = today();
      } finally {
        draftSuspended = false;
      }
    }
    state.draftDirty = false;
    setDraftBar('', '', false);
    renderDraftsList();
  }

  function formatDraftTime(ts) {
    var date = new Date(ts || 0);
    if (isNaN(date.getTime())) return '';
    var hours = date.getHours();
    var minutes = date.getMinutes();
    var suffix = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12;
    if (!hours) hours = 12;
    return (
      MONTHS[date.getMonth()] +
      ' ' +
      date.getDate() +
      ', ' +
      hours +
      ':' +
      (minutes < 10 ? '0' : '') +
      minutes +
      ' ' +
      suffix
    );
  }

  function describeStoredDraft(key, payload) {
    var fields = (payload && payload.fields) || {};
    var editing = key.indexOf('edit-') === 0;
    var kind = editing ? key.slice(5, key.indexOf(':')) : '';
    var name = editing ? 'editing draft' : 'draft';
    var snippet = '';
    if (fields.mode === 'post') {
      var typeLabel =
        fields.type === 'quote'
          ? 'quote'
          : fields.type === 'image'
            ? 'image post'
            : fields.type === 'fic'
              ? 'fic update'
              : 'feed post';
      name = editing ? 'editing post' : typeLabel;
      snippet =
        fields.title || fields.text || fields.note || fields.caption || fields.alt || fields.source || fields.tags || '';
    } else if (fields.mode === 'story') {
      var storyTitle = '';
      if (fields.story && fields.story !== '__new') {
        var fic = findFic(fields.story);
        storyTitle = fic ? fic.title : fields.story;
      }
      if (editing && kind === 'chapter') {
        name = 'editing chapter' + (storyTitle ? ' · ' + storyTitle : '');
        snippet = fields.chapterTitle || fields.chapterText || '';
      } else if (editing && kind === 'story') {
        name = 'editing story' + (storyTitle ? ' · ' + storyTitle : '');
        snippet = fields.storySummary || fields.storyTitle || fields.storyTags || '';
      } else {
        name = fields.story === '__new' || !storyTitle ? 'new story' : 'chapter for ' + storyTitle;
        snippet = fields.chapterTitle || fields.storyTitle || fields.chapterText || fields.storySummary || fields.storyTags || '';
      }
    } else if (fields.mode === 'oc') {
      name = editing ? 'editing character' : 'new character';
      var ocText = fields.text && trimText(fields.text) !== trimText(OC_TEXT_TEMPLATE) ? fields.text : '';
      snippet = fields.name || fields.short || fields.tags || ocText;
    }
    snippet = String(snippet || '')
      .replace(/[#>*_`~|[\]{}()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (snippet.length > 56) snippet = snippet.slice(0, 55) + '…';
    var title = name + (snippet ? ' — ' + snippet : '');
    var when = formatDraftTime(payload && payload.savedAt);
    var needsImages =
      !!(payload && payload.hadImages) ||
      (!editing && fields.mode === 'post' && fields.type === 'image');
    var meta = 'saved ' + (when || 'in this browser');
    if (needsImages) meta += ' · images not saved; pick them again when you publish';
    return { title: title, meta: meta };
  }

  function listStoredDrafts() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var storeKey = localStorage.key(i);
        if (!storeKey || storeKey.indexOf(DRAFT_PREFIX) !== 0) continue;
        var key = storeKey.slice(DRAFT_PREFIX.length);
        if (!key) continue;
        var payload = readDraft(key);
        if (!payload || !hasMeaningfulDraft(payload.fields)) continue;
        out.push({ key: key, payload: payload });
      }
    } catch (error) {
      /* storage can be blocked */
    }
    out.sort(function (a, b) {
      return (b.payload.savedAt || 0) - (a.payload.savedAt || 0);
    });
    return out;
  }

  function renderDraftsList() {
    if (!draftsList || !draftsPanel) return;
    var drafts = listStoredDrafts();
    draftsList.innerHTML = '';
    if (draftsCount) {
      draftsCount.textContent = drafts.length ? drafts.length + (drafts.length === 1 ? ' draft' : ' drafts') : '';
    }
    if (!drafts.length) {
      draftsPanel.hidden = true;
      return;
    }
    draftsPanel.hidden = false;
    var currentKey = currentDraftKey();
    drafts.forEach(function (item) {
      var info = describeStoredDraft(item.key, item.payload);
      var row = document.createElement('li');
      row.className = 'compose-draft-item' + (item.key === currentKey ? ' is-current' : '');
      row.setAttribute('data-draft-key', item.key);

      var infoEl = document.createElement('div');
      infoEl.className = 'compose-draft-info';
      var nameEl = document.createElement('span');
      nameEl.className = 'compose-draft-name';
      nameEl.textContent = info.title;
      var metaEl = document.createElement('span');
      metaEl.className = 'compose-draft-meta';
      metaEl.textContent = info.meta;
      infoEl.appendChild(nameEl);
      infoEl.appendChild(metaEl);

      var actions = document.createElement('div');
      actions.className = 'compose-draft-actions';
      var openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn btn-ghost btn-small';
      openBtn.textContent = 'open';
      openBtn.setAttribute('data-draft-open', item.key);
      openBtn.addEventListener('click', function () {
        openSavedDraft(item.key);
      });
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-small compose-danger';
      delBtn.textContent = 'discard';
      delBtn.setAttribute('data-draft-discard', item.key);
      delBtn.addEventListener('click', function () {
        discardSavedDraft(item.key);
      });
      actions.appendChild(openBtn);
      actions.appendChild(delBtn);

      row.appendChild(infoEl);
      row.appendChild(actions);
      draftsList.appendChild(row);
    });
  }

  function leaveEditQuietly() {
    if (!state.editing) return;
    state.editing = null;
    if (storySelect) storySelect.disabled = false;
    hideEditingBanner();
    resetForm();
    setFormMsg('', '');
  }

  function openSavedDraft(key) {
    flushDraftSave();
    var payload = readDraft(key);
    var expected = key === 'post' || key === 'story' || key === 'oc' ? key : '';
    var valid = payload && hasMeaningfulDraft(payload.fields) && (!expected || payload.fields.mode === expected);
    if (!valid) {
      removeDraftKey(key);
      setDraftBar('that draft is no longer saved.', 'error', false);
      renderDraftsList();
      return;
    }
    if (key.indexOf('edit-') === 0) {
      openEditDraftKey(key);
      return;
    }
    if (state.loadingEdit) return;
    if (state.editing) leaveEditQuietly();
    state.draftDirty = false;
    draftSuspended = true;
    try {
      applyDraftFields(payload.fields);
    } finally {
      draftSuspended = false;
    }
    state.draftDirty = false;
    setStored(DRAFT_LAST_KEY, key);
    showRestoredDraft(payload);
    renderDraftsList();
  }

  function openEditDraftKey(key) {
    if (state.loadingEdit) return;
    if (state.editing) leaveEditQuietly();
    var sep = key.indexOf(':');
    var kind = key.slice(5, sep);
    var path = key.slice(sep + 1);
    var task = null;
    if (kind === 'post') {
      task = openEditPostPath(path);
    } else if (kind === 'chapter') {
      var parts = path.split('/');
      if (parts.length >= 5 && parts[2] && parts[4]) task = openEditChapterFile(parts[2], parts[4]);
    } else if (kind === 'story') {
      var storyParts = path.split('/');
      if (storyParts.length >= 3 && storyParts[2]) task = openEditStorySlug(storyParts[2]);
    } else if (kind === 'oc') {
      task = openEditOcItem({ path: path, name: path.split('/').pop() || path });
    }
    if (!task || !task.then) {
      setFormMsg('Could not open that draft.', 'error');
      return;
    }
    task.then(function (ok) {
      if (ok === false) return;
      setStored(DRAFT_LAST_KEY, key);
      renderDraftsList();
    });
  }

  function discardSavedDraft(key) {
    if (!key) return;
    if (window.confirm && !window.confirm('Discard this draft? This removes the saved text in this browser.')) return;
    var isCurrent = currentDraftKey() === key;
    var wasEditing = !!(state.editing && isCurrent);
    if (draftTimer) {
      clearTimeout(draftTimer);
      draftTimer = null;
    }
    removeDraftKey(key);
    if (isCurrent) {
      state.draftDirty = false;
      if (wasEditing) {
        leaveEditQuietly();
      } else {
        draftSuspended = true;
        try {
          resetForm();
          if (dateInput) dateInput.value = today();
        } finally {
          draftSuspended = false;
        }
      }
      setDraftBar('', '', false);
    }
    renderDraftsList();
  }

  /* ---------- small helpers ---------- */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function today() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = '0' + m;
    if (day.length < 2) day = '0' + day;
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function formatDate(iso) {
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!match) return String(iso || '');
    return (MONTHS[Number(match[2]) - 1] || '') + ' ' + Number(match[3]) + ', ' + match[1];
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44)
      .replace(/-+$/g, '');
  }

  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || '');
        resolve(result.indexOf(',') !== -1 ? result.slice(result.indexOf(',') + 1) : result);
      };
      reader.onerror = function () {
        reject(new Error('Could not read the image file.'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function b64ToUtf8(base64) {
    var bin = atob(String(base64 || '').replace(/\s+/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function chapterMarkdown(title, body) {
    var clean = String(title || '').replace(/\s+/g, ' ').trim();
    if (/^[\[\]"']/.test(clean)) clean = '"' + clean.replace(/"/g, "'") + '"';
    return (
      '---\ntitle: ' +
      clean +
      '\n---\n\n' +
      String(body || '').replace(/\r\n/g, '\n').trim() +
      '\n'
    );
  }

  function setMessage(el, message, kind) {
    if (!el) return;
    el.textContent = message || '';
    el.className = el.className.replace(/\s*is-(error|ok)\b/g, '');
    if (message && kind === 'error') el.className += ' is-error';
    if (message && kind === 'ok') el.className += ' is-ok';
  }

  function setOkHtml(html) {
    if (!formMsg) return;
    formMsg.className = 'compose-msg is-ok';
    formMsg.innerHTML = html;
  }

  function parseChapter(text) {
    var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    if (lines[0] === '---') {
      var close = -1;
      for (var i = 1; i < lines.length; i++) {
        if (lines[i] === '---') {
          close = i;
          break;
        }
      }
      if (close !== -1) {
        var title = '';
        for (var j = 1; j < close; j++) {
          var match = /^title:\s*(.*)$/.exec(lines[j]);
          if (match) {
            title = match[1].trim();
            if (/^".*"$/.test(title) || /^'.*'$/.test(title)) title = title.slice(1, -1);
            break;
          }
        }
        return { title: title, body: lines.slice(close + 1).join('\n').replace(/^\n+/, '') };
      }
    }
    return { title: '', body: String(text || '') };
  }

  function yamlScalar(value) {
    var clean = String(value || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    if (/[:#\[\]{},"']/.test(clean) || /^[-?*!&|>%@`]/.test(clean)) {
      return '"' + clean.replace(/"/g, "'") + '"';
    }
    return clean;
  }

  function yamlProfileScalar(value) {
    var clean = String(value || '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map(function (line) {
        return line.replace(/[ \t]+$/, '');
      })
      .join('\n')
      .trim();
    if (!clean) return '';
    if (clean.indexOf('\n') !== -1) return JSON.stringify(clean);
    return yamlScalar(clean);
  }

  function ocMarkdown(fields) {
    var lines = ['---'];
    lines.push('name: ' + yamlScalar(fields.name));
    if (fields.kind) lines.push('kind: ' + yamlScalar(fields.kind));
    if (fields.creator) lines.push('creator: ' + yamlScalar(fields.creator));
    var profile = fields.profile || {};
    ocFieldInputs.forEach(function (el) {
      var key = el.getAttribute('data-oc-field');
      if (key && profile[key]) lines.push(key + ': ' + yamlProfileScalar(profile[key]));
    });
    if (fields.story) lines.push('story: ' + yamlScalar(fields.story));
    if (fields.portrait) lines.push('portrait: ' + fields.portrait);
    if (fields.artist) lines.push('artist: ' + yamlScalar(fields.artist));
    if (fields.color) lines.push('color: "' + fields.color + '"');
    if (fields.short) lines.push('short: ' + yamlScalar(fields.short));
    if (fields.gallery && fields.gallery.length) {
      lines.push('gallery: [' + fields.gallery.join(', ') + ']');
      var captions = fields.captions || [];
      var hasCaption = captions.some(function (text) {
        return !!String(text || '').trim();
      });
      if (hasCaption) {
        lines.push('gallery_captions:');
        fields.gallery.forEach(function (_, index) {
          lines.push('  - ' + (yamlScalar(captions[index] || '') || '""'));
        });
      }
    }
    ['hissatsu', 'gimmicks'].forEach(function (kind) {
      var rows = fields[kind] || [];
      if (!rows.length) return;
      lines.push(kind + ':');
      rows.forEach(function (row) {
        lines.push('  - ' + JSON.stringify(row));
      });
    });
    if (fields.tags && fields.tags.length) lines.push('tags: [' + fields.tags.join(', ') + ']');
    lines.push('---');
    return lines.join('\n') + '\n\n' + String(fields.body || '').replace(/\r\n/g, '\n').trim() + '\n';
  }

  function parseOc(text) {
    var data = {};
    var body = String(text || '').replace(/\r\n/g, '\n');
    if (body.indexOf('---\n') === 0) {
      var close = body.indexOf('\n---', 4);
      if (close !== -1) {
        var lines = body.slice(4, close).split('\n');
        var currentList = null;
        for (var i = 0; i < lines.length; i++) {
          var listMatch = /^\s+-\s+(.*)$/.exec(lines[i]);
          if (listMatch && currentList) {
            var listValue = listMatch[1].trim();
            if (/^".*"$/.test(listValue) || /^'.*'$/.test(listValue)) listValue = listValue.slice(1, -1);
            currentList.push(listValue);
            continue;
          }
          var pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[i]);
          if (!pair) continue;
          var key = pair[1];
          var value = String(pair[2] || '').trim();
          currentList = null;
          if (
            value === '' &&
            i + 1 < lines.length &&
            /^\s+-\s+/.test(lines[i + 1])
          ) {
            data[key] = [];
            currentList = data[key];
          } else if (value.charAt(0) === '[' && value.charAt(value.length - 1) === ']') {
            data[key] = value
              .slice(1, -1)
              .split(',')
              .map(function (part) {
                var item = part.trim();
                if (/^".*"$/.test(item) || /^'.*'$/.test(item)) item = item.slice(1, -1);
                return item;
              })
              .filter(Boolean);
          } else {
            if (value.charAt(0) === '"' && value.charAt(value.length - 1) === '"') {
              var quoted = value.slice(1, -1);
              if (quoted.indexOf('\\') !== -1) {
                try {
                  value = JSON.parse(value);
                } catch (error) {
                  value = quoted;
                }
              } else {
                value = quoted;
              }
            } else if (/^'.*'$/.test(value)) {
              value = value.slice(1, -1);
            }
            data[key] = value;
          }
        }
        body = body.slice(close + 4).replace(/^\n+/, '');
      }
    }
    return { data: data, body: body };
  }

  function ocOtherInputFor(el) {
    return el && el.id ? byId(el.id + '-other') : null;
  }

  function syncOcChoice(el) {
    var other = ocOtherInputFor(el);
    if (!other) return;
    var on = el.value === '__other';
    other.hidden = !on;
    if (!on) other.value = '';
  }

  function ocFieldValue(el) {
    var value = el.value;
    if (value === '__other') {
      var other = ocOtherInputFor(el);
      var text = other ? String(other.value || '').replace(/\s+/g, ' ').trim() : '';
      var fallback = el.getAttribute ? el.getAttribute('data-oc-fallback') : '';
      if (fallback) {
        return capitalizeOcOther(text) || fallback;
      }
      return text;
    }
    if (el.tagName === 'TEXTAREA') {
      return String(value || '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map(function (line) {
          return line.replace(/[ \t]+$/, '');
        })
        .join('\n')
        .trim();
    }
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function fillOcField(el, value) {
    var text = typeof value === 'string' ? value : '';
    var other = ocOtherInputFor(el);
    if (el.tagName === 'SELECT') {
      var found = '';
      var lower = text.toLowerCase();
      for (var i = 0; i < el.options.length; i++) {
        var optionValue = el.options[i].value;
        if (!optionValue || optionValue === '__other' || !text) continue;
        if (optionValue === text) {
          found = optionValue;
          break;
        }
        if (!found && optionValue.toLowerCase() === lower) found = optionValue;
      }
      if (found) {
        el.value = found;
        if (other) other.value = '';
      } else if (text) {
        var fallback = el.getAttribute ? el.getAttribute('data-oc-fallback') : '';
        el.value = '__other';
        if (other) {
          other.value = fallback && text.toLowerCase() === fallback.toLowerCase() ? '' : text;
        }
      } else {
        el.value = '';
        if (other) other.value = '';
      }
      syncOcChoice(el);
      if (window.zayRefreshPicker) window.zayRefreshPicker(el);
    } else {
      el.value = text;
    }
  }

  function readOcFields() {
    var out = {};
    ocFieldInputs.forEach(function (el) {
      var key = el.getAttribute('data-oc-field');
      var value = ocFieldValue(el);
      if (key && value) out[key] = value;
    });
    return out;
  }

  function fillOcFields(data) {
    ocFieldInputs.forEach(function (el) {
      var key = el.getAttribute('data-oc-field');
      fillOcField(el, data && typeof data[key] === 'string' ? data[key] : '');
    });
  }

  // Mirror of stripEmptyHeadings in src/markdown.js, for the live preview.
  function stripEmptyOcSections(markdown) {
    var lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
    var root = { level: 0, heading: null, content: [], children: [] };
    var stack = [root];
    lines.forEach(function (line) {
      var match = /^(#{2,6})\s+.*$/.exec(line);
      if (match) {
        var node = { level: match[1].length, heading: line, content: [], children: [] };
        while (stack.length > 1 && stack[stack.length - 1].level >= node.level) stack.pop();
        stack[stack.length - 1].children.push(node);
        stack.push(node);
      } else {
        stack[stack.length - 1].content.push(line);
      }
    });
    function render(node) {
      var blocks = [];
      var bodyText = node.content.join('\n').trim();
      if (bodyText) blocks.push(bodyText);
      node.children.forEach(function (child) {
        var rendered = render(child);
        if (rendered) blocks.push(rendered);
      });
      if (!node.heading) return blocks.join('\n\n');
      if (!blocks.length) return '';
      return node.heading + '\n' + blocks.join('\n\n');
    }
    return render(root);
  }

  function setGateMsg(message, kind) {
    setMessage(gateMsg, message, kind);
  }

  function setFormMsg(message, kind) {
    setMessage(formMsg, message, kind);
  }

  function clearOcError(key) {
    var field = ocErrorFields[key];
    var msgEl = ocErrorEls[key];
    if (field) {
      field.classList.remove('is-invalid');
      field.removeAttribute('aria-invalid');
    }
    if (msgEl) {
      msgEl.textContent = '';
      msgEl.hidden = true;
    }
  }

  function setOcError(key, message) {
    var field = ocErrorFields[key];
    var msgEl = ocErrorEls[key];
    if (field) {
      field.classList.add('is-invalid');
      field.setAttribute('aria-invalid', 'true');
    }
    if (msgEl) {
      msgEl.textContent = message;
      msgEl.hidden = false;
    }
  }

  function clearOcErrors() {
    Object.keys(ocErrorFields).forEach(clearOcError);
  }

  /* ---------- markdown preview (close to src/markdown.js) ---------- */

  function mdInline(text) {
    var stash = [];
    function put(html) {
      stash.push(html);
      return '\u0000' + (stash.length - 1) + '\u0000';
    }
    var s = esc(text);
    s = s.replace(/`([^`]+)`/g, function (_, code) {
      return put('<code>' + code + '</code>');
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (match, label, url) {
      if (!/^(https?:\/\/|mailto:|\/|#)/.test(url)) return match;
      var ext = /^https?:\/\//.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return put('<a class="text-link" href="' + url + '"' + ext + '>' + label + '</a>');
    });
    s = s.replace(
      /\[([^\]\n]+)\]\{(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|[a-zA-Z]+)\}/g,
      function (_, inner, color) {
        return (
          '<span class="md-color" style="color:' + color.toLowerCase() + '">' + inner + '</span>'
        );
      }
    );
    s = s.replace(
      /\[color\s*=\s*(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|[a-zA-Z]+)\]([\s\S]+?)\[\/color\]/gi,
      function (_, color, inner) {
        return (
          '<span class="md-color" style="color:' + color.toLowerCase() + '">' + inner + '</span>'
        );
      }
    );
    s = s.replace(
      /\|\|([\s\S]+?)\|\|/g,
      '<label class="md-spoiler"><input type="checkbox" class="md-spoiler-toggle"><span class="md-spoiler-text">$1</span></label>'
    );
    s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    s = s.replace(/__([^_\n]+)__/g, '<u>$1</u>');
    return s.replace(/\u0000(\d+)\u0000/g, function (_, i) {
      return stash[Number(i)];
    });
  }

  var chapterImageRe =
    /^!\[([^\]]*)\]\((\/assets\/images\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpe?g|png|webp|gif)|https?:\/\/[^\s)]+)\)$/i;

  function mdBlock(raw) {
    var lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var i = 0;

    function imageHtml(line) {
      var match = chapterImageRe.exec(line.trim());
      if (!match) return '';
      var alt = match[1].trim();
      var src = state.chapterPhotoPreviews[match[2]] || match[2];
      return (
        '<figure class="prose-figure"><img src="' +
        esc(src) +
        '" alt="' +
        esc(alt) +
        '" loading="lazy">' +
        (alt ? '<figcaption>' + mdInline(alt) + '</figcaption>' : '') +
        '</figure>'
      );
    }

    function isStart(line) {
      return (
        /^(#{2,3})\s+/.test(line) ||
        /^>\s?/.test(line) ||
        /^\s*[-*]\s+/.test(line) ||
        /^(-{3,}|\*{3,})\s*$/.test(line) ||
        chapterImageRe.test(line.trim())
      );
    }

    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) {
        i++;
        continue;
      }
      var heading = line.match(/^(#{2,3})\s+(.*)$/);
      if (heading) {
        html.push(
          '<h' + heading[1].length + '>' + mdInline(heading[2].trim()) + '</h' + heading[1].length + '>'
        );
        i++;
        continue;
      }
      if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
        html.push('<hr>');
        i++;
        continue;
      }
      var figure = imageHtml(line);
      if (figure) {
        html.push(figure);
        i++;
        continue;
      }
      if (/^>\s?/.test(line)) {
        var quoted = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoted.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        html.push('<blockquote>' + mdInline(quoted.join(' ')) + '</blockquote>');
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          items.push('<li>' + mdInline(lines[i].replace(/^\s*[-*]\s+/, '')) + '</li>');
          i++;
        }
        html.push('<ul>' + items.join('') + '</ul>');
        continue;
      }
      var buf = [];
      while (i < lines.length && lines[i].trim() && !isStart(lines[i])) {
        buf.push(lines[i].trim());
        i++;
      }
      html.push('<p>' + mdInline(buf.join(' ')) + '</p>');
    }

    if (!html.length) html.push('<p><br></p>');
    return html.join('\n');
  }

  /* ---------- GitHub API ---------- */

  function api(path, options) {
    options = options || {};
    var headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    if (options.body) headers['Content-Type'] = 'application/json';

    return fetch('https://api.github.com' + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (error) {
          data = null;
        }
        return {
          ok: res.ok,
          status: res.status,
          data: data,
          accepted: res.headers.get('x-accepted-github-permissions') || '',
        };
      });
    });
  }

  function apiError(res) {
    if (res.status === 401) {
      return 'GitHub did not accept the token. Check that you copied all of it, or make a new token.';
    }
    if (res.status === 403) {
      var raw = res.data && res.data.message ? String(res.data.message) : '';
      if (/rate limit/i.test(raw)) {
        return 'GitHub rate limit reached. Wait a few minutes, then try again.';
      }
      var extra = '';
      if (/resource not accessible/i.test(raw)) {
        extra =
          ' This means the token cannot write files yet. On github.com/settings/personal-access-tokens, edit the token: Repository access must include ' +
          REPO +
          ', and under Repository permissions set Contents to Read and write. Click Update token, wait about a minute, then try again.';
      } else {
        extra =
          ' On github.com/settings/personal-access-tokens, check that the token can access ' +
          REPO +
          ' and that Repository permissions → Contents is Read and write. Click Update token, wait about a minute, then try again.';
      }
      if (res.accepted) extra += ' (GitHub says this action needs: ' + res.accepted + ')';
      return 'GitHub refused the request (403)' + (raw ? ': ' + raw + '.' : '.') + extra;
    }
    if (res.status === 404) {
      return (
        'Could not open ' +
        REPO +
        '. Check that you can see this repo on GitHub (ask Sepheru to add your account to the organization), and that the token can access it.'
      );
    }
    if (res.status === 422) {
      return 'GitHub could not save this post. It may already exist, or the token needs Contents read and write access.';
    }
    if (res.status === 409) {
      return 'GitHub reported a conflict because the file changed since you opened it. Reload the page, open the item again, and save again.';
    }
    var detail = res.data && res.data.message ? ' GitHub says: ' + res.data.message : '';
    return 'GitHub request failed (' + res.status + ').' + detail;
  }

  function validateToken() {
    return api('/user')
      .then(function (userRes) {
        var login =
          userRes.ok && userRes.data && userRes.data.login ? userRes.data.login : '';
        return api('/repos/' + REPO).then(function (repoRes) {
          if (!repoRes.ok) {
            var message = apiError(repoRes);
            if (repoRes.status === 404 && login) {
              message =
                'The token belongs to the GitHub account "' +
                login +
                '", but that account cannot open ' +
                REPO +
                '. Open https://github.com/' +
                REPO +
                ' in your browser while signed in as "' +
                login +
                '". If it does not open, ask Sepheru to add "' +
                login +
                '" to the organization that owns the repo. If it does open, make a new token with Resource owner set to ' +
                REPO.split('/')[0] +
                ', Repository access set to Only select repositories → ' +
                REPO +
                ', and Contents set to Read and write. If the org needs to approve the token, wait for approval before you connect.';
            }
            return { ok: false, status: repoRes.status, message: message, login: login };
          }
          return api(
            '/repos/' + REPO + '/contents/content/site.json?ref=' + encodeURIComponent(BRANCH)
          ).then(function (contentsRes) {
            if (!contentsRes.ok) {
              return {
                ok: false,
                status: contentsRes.status,
                login: login,
                message:
                  'Connected as "' +
                  (login || 'your GitHub account') +
                  '", but GitHub did not let this token read files in ' +
                  REPO +
                  '. On github.com/settings/personal-access-tokens, edit the token: Repository access must include ' +
                  REPO +
                  ', and under Repository permissions set Contents to Read and write. Click Update token, wait about a minute, then connect again.',
              };
            }
            return { ok: true, status: 200, user: login || state.user || '' };
          });
        });
      })
      .catch(function () {
        return {
          ok: false,
          status: 0,
          message: 'Could not reach GitHub. Check your internet connection and try again.',
        };
      });
  }

  function fileExists(path) {
    return api('/repos/' + REPO + '/contents/' + encodeURI(path) + '?ref=' + encodeURIComponent(BRANCH)).then(
      function (res) {
        if (res.status === 404) return false;
        if (res.ok) return true;
        throw new Error(apiError(res));
      }
    );
  }

  function getFile(path) {
    return api('/repos/' + REPO + '/contents/' + encodeURI(path) + '?ref=' + encodeURIComponent(BRANCH)).then(
      function (res) {
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(apiError(res));
        return {
          sha: res.data && res.data.sha,
          text: b64ToUtf8(res.data && typeof res.data.content === 'string' ? res.data.content : ''),
        };
      }
    );
  }

  function putFile(path, text, message, sha) {
    var body = { message: message, content: utf8ToBase64(text), branch: BRANCH };
    if (sha) body.sha = sha;
    return api('/repos/' + REPO + '/contents/' + encodeURI(path), { method: 'PUT', body: body }).then(
      function (res) {
        if (!res.ok) throw new Error(apiError(res));
        return res.data;
      }
    );
  }

  /* ---------- connect / disconnect ---------- */

  function showEditor() {
    if (gate) gate.hidden = true;
    if (editor) editor.hidden = false;
    if (userEl) userEl.textContent = state.user || 'github user';
    if (!state.draftBooted) {
      state.draftBooted = true;
      restoreBootDraft();
    }
    renderDraftsList();
    updatePreview();
    if (state.mode === 'oc') loadGalleryPosts();
  }

  function connect() {
    var token = tokenInput ? tokenInput.value.trim() : '';
    if (!token) {
      setGateMsg('Paste your token first.', 'error');
      return;
    }
    state.token = token;
    setGateMsg('checking the token…', '');
    if (connectBtn) connectBtn.disabled = true;

    validateToken().then(function (result) {
      if (connectBtn) connectBtn.disabled = false;
      if (!result.ok) {
        state.token = '';
        setGateMsg(result.message, 'error');
        return;
      }
      state.user = result.user || state.user || '';
      setStored(TOKEN_KEY, token);
      setStored(USER_KEY, state.user);
      if (tokenInput) tokenInput.value = '';
      setGateMsg('');
      setFormMsg('');
      showEditor();
      if (window.zayShowPostLinks) window.zayShowPostLinks(true);
    });
  }

  function disconnect() {
    flushDraftSave();
    state.token = '';
    state.user = '';
    setStored(TOKEN_KEY, '');
    setStored(USER_KEY, '');
    if (editor) editor.hidden = true;
    if (gate) gate.hidden = false;
    if (window.zayShowPostLinks) window.zayShowPostLinks(false);
    setFormMsg('');
    setGateMsg('Disconnected. The token was removed from this browser.', '');
  }

  /* ---------- post type + form preview ---------- */

  function setType(type) {
    state.type = type;
    typeButtons.forEach(function (button) {
      var on = button.getAttribute('data-post-type') === type;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    forEls.forEach(function (el) {
      var allowed = el.getAttribute('data-for').split(' ');
      el.hidden = allowed.indexOf(type) === -1;
    });
    if (textLabel) {
      textLabel.textContent = type === 'quote' ? 'quote' : 'post text';
    }
    if (textInput) {
      textInput.placeholder =
        type === 'quote' ? 'a line worth keeping…' : 'write your post…';
    }
    updatePreview();
  }

  function isNewStory() {
    return !storySelect || storySelect.value === '__new' || !findFic(storySelect.value);
  }

  function isEditingStory() {
    return !!(state.editing && state.editing.kind === 'story');
  }

  function updatePublishLabel() {
    if (!publishBtn || state.publishing) return;
    if (state.editing) {
      publishBtn.textContent = 'save changes';
    } else if (state.mode === 'post') {
      publishBtn.textContent = 'publish post';
    } else if (state.mode === 'story') {
      publishBtn.textContent = isNewStory() ? 'create story' : 'publish chapter';
    } else if (state.mode === 'oc') {
      publishBtn.textContent = 'publish character';
    } else if (state.mode === 'misc') {
      publishBtn.textContent = state.editing ? 'save changes' : 'publish misc page';
    } else if (state.mode === 'team') {
      publishBtn.textContent = 'publish team';
    }
  }

  function setMode(mode) {
    state.mode = mode;
    modeButtons.forEach(function (button) {
      var on = button.getAttribute('data-post-mode') === mode;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    modeBodies.forEach(function (el) {
      el.hidden = el.getAttribute('data-mode-body') !== mode;
    });
    if (publishRow) publishRow.hidden = mode === 'manage';
    resetDeleteConfirm();
    clearOcErrors();
    if (mode === 'manage') onEnterManage();
    updatePublishLabel();
    updatePreview();
    if (mode === 'story') syncStoryFields();
    if (mode === 'oc') loadGalleryPosts();
    if (mode === 'misc') syncMiscOthers();
  }

  function syncStoryFields() {
    var isNew = isNewStory();
    var editingStory = isEditingStory();
    storyEls.forEach(function (el) {
      el.hidden = el.getAttribute('data-story') === 'new' ? !isNew : isNew || editingStory;
    });
    if (storyDetailsEl) storyDetailsEl.hidden = !(isNew || editingStory);
    chapterFieldEls.forEach(function (el) {
      el.hidden = editingStory;
    });
    if (storyEditHint) storyEditHint.hidden = !editingStory;
    if (coverKeepHint) coverKeepHint.hidden = !editingStory;
    updatePublishLabel();
    updatePreview();
  }

  function readStoryTags() {
    var raw = storyTagsInput ? storyTagsInput.value : '';
    var seen = [];
    raw
      .split(',')
      .map(function (tag) {
        return tag.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, ' ');
      })
      .forEach(function (tag) {
        if (tag && seen.indexOf(tag) === -1) seen.push(tag);
      });
    return seen;
  }

  function readTags() {
    var raw = tagsInput ? tagsInput.value : '';
    var tags = raw
      .split(',')
      .map(function (tag) {
        return tag.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, ' ');
      })
      .filter(Boolean);
    if (state.type === 'image' && fanartCheck && fanartCheck.checked) tags.push('fanart');
    var seen = [];
    tags.forEach(function (tag) {
      if (seen.indexOf(tag) === -1) seen.push(tag);
    });
    return seen;
  }

  function readOcTags() {
    var raw = ocTagsInput ? ocTagsInput.value : '';
    var seen = [];
    raw
      .split(',')
      .map(function (tag) {
        return tag
          .trim()
          .replace(/^#+/, '')
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .replace(/[\[\],]/g, '');
      })
      .forEach(function (tag) {
        if (tag && seen.indexOf(tag) === -1) seen.push(tag);
      });
    return seen;
  }

  function findFic(slug) {
    for (var i = 0; i < fics.length; i++) {
      if (fics[i].slug === slug) return fics[i];
    }
    return null;
  }

  function plural(count, word) {
    return count + ' ' + word + (count === 1 ? '' : 's');
  }

  function updateStoryPreview() {
    if (!preview) return;
    var editingStory = isEditingStory();
    var isNew = isNewStory();
    var showDetails = isNew || editingStory;
    var fic = showDetails ? null : findFic(storySelect ? storySelect.value : '');
    var chapterTitle = chapterTitleInput ? chapterTitleInput.value.trim() : '';
    var chapterText = chapterTextInput ? chapterTextInput.value : '';
    var editingChapterNum = 0;
    if (state.editing && state.editing.kind === 'chapter' && state.editing.chapterFile) {
      var numMatch = /^(\d+)/.exec(state.editing.chapterFile);
      if (numMatch) editingChapterNum = Number(numMatch[1]);
    }
    var num = showDetails ? 1 : editingChapterNum || (fic ? fic.chapters + 1 : 1);
    var pad = String(num).length < 2 ? '0' + num : String(num);
    var storyTitle = showDetails
      ? (storyTitleInput ? storyTitleInput.value.trim() : '')
      : fic
        ? fic.title
        : 'story';
    var headKind = editingStory ? 'story details' : isNew ? 'new story' : 'chapter ' + pad;
    var headDate = showDetails ? (editingStory ? 'editing' : 'draft') : storyTitle;
    var content = '';
    var coverSrc =
      state.coverUrl || (editingStory && state.editing.existingCover ? state.editing.existingCover : '');

    if (showDetails) {
      var summary = storySummaryInput ? storySummaryInput.value.trim() : '';
      var statusVal = storyStatusSelect ? storyStatusSelect.value : 'ongoing';
      var tagList = [statusVal].concat(readStoryTags());
      content =
        (coverSrc
          ? '<figure class="post-art"><img src="' + esc(coverSrc) + '" alt=""></figure>'
          : '') +
        '<h2 class="post-title">' +
        esc(storyTitle || 'untitled story') +
        '</h2>' +
        (summary
          ? '<div class="prose prose--post">' + mdBlock(summary) + '</div>'
          : '<p class="empty-note">add a summary to describe the story.</p>') +
        '<div class="tags">' +
        tagList
          .map(function (tag) {
            return '<span class="tag tag-static">#' + esc(tag) + '</span>';
          })
          .join('') +
        '</div>';
    } else {
      content =
        '<h2 class="post-title">' +
        esc(chapterTitle || 'untitled chapter') +
        '</h2>' +
        '<div class="prose prose--post">' +
        mdBlock(chapterText) +
        '</div>';
    }

    preview.innerHTML =
      '<article class="post post--chapter">' +
      '<header class="post-head">' +
      '<span class="post-kind">' +
      esc(headKind) +
      '</span>' +
      '<time class="post-date">' +
      esc(headDate) +
      '</time>' +
      '</header>' +
      content +
      '</article>';
  }

  function updateOcPreview() {
    if (!preview) return;
    var name = ocNameInput ? ocNameInput.value.trim() : '';
    var short = ocShortInput ? ocShortInput.value.trim() : '';
    var story = readOcStory();
    var fic = story ? findFic(story) : null;
    var tags = readOcTags();
    var text = ocTextInput ? ocTextInput.value : '';
    var portrait =
      state.portraitUrl ||
      (state.editing && state.editing.kind === 'oc' ? state.editing.existingPortrait : '');
    var previewOcArtist = readOcArtist();
    var previewKind = readOcKind();
    var previewCreator = readOcCreator();
    var previewCreatorLower = String(previewCreator || '').toLowerCase();
    var showPreviewCreator = !!(previewCreator && previewCreatorLower !== 'zay' && previewCreator !== 'others');
    var previewCreatorShown =
      previewCreatorLower === 'rue'
        ? 'Rue'
        : previewCreatorLower === 'ruezay'
          ? 'RueZay'
          : previewCreator;
    var facts = [];
    if (previewKind && previewKind !== 'oc' && previewKind !== 'canon') facts.push('type: ' + previewKind);
    ocFieldInputs.forEach(function (el) {
      var value = ocFieldValue(el);
      if (!value) return;
      var label = el.getAttribute('data-oc-label') || el.getAttribute('data-oc-field');
      facts.push(label + ': ' + value);
    });

    preview.innerHTML =
      '<article class="post post--chapter">' +
      '<header class="post-head">' +
      '<span class="post-kind">character</span>' +
      '<time class="post-date">' +
      esc(fic ? fic.title : story || 'wiki entry') +
      '</time>' +
      '</header>' +
      (portrait
        ? '<figure class="post-art"><img src="' +
          esc(portrait) +
          '" alt="portrait of ' +
          esc(name || 'character') +
          '"></figure>'
        : '') +
      '<h2 class="post-title">' +
      esc(name || 'character name') +
      '</h2>' +
      (previewOcArtist
        ? '<p class="post-artist">art by <span>' + esc(previewOcArtist) + '</span></p>'
        : '') +
      (showPreviewCreator
        ? '<p class="infobox-creator">created by <span>' + esc(previewCreatorShown) + '</span></p>'
        : '') +
      (facts.length
        ? '<div class="compose-hint compose-oc-preview-facts">' +
          facts
            .map(function (fact) {
              return '<div>' + esc(fact) + '</div>';
            })
            .join('') +
          '</div>'
        : '') +
      (short ? '<p class="oc-short">' + esc(short) + '</p>' : '') +
      '<div class="prose prose--post">' +
      mdBlock(stripEmptyOcSections(text)) +
      '</div>' +
      ocMovesPreviewHtml() +
      ocGalleryPreviewHtml() +
      (tags.length
        ? '<footer class="post-foot"><div class="tags">' +
          tags
            .map(function (tag) {
              return '<span class="tag tag-static">#' + esc(tag) + '</span>';
            })
            .join('') +
          '</div></footer>'
        : '') +
      '</article>';
  }

  function updatePreview() {
    if (!preview) return;
    if (state.mode === 'manage') {
      updateManagePreview();
      return;
    }
    if (state.mode === 'oc') {
      updateOcPreview();
      return;
    }
    if (state.mode === 'misc') {
      updateMiscPreview();
      return;
    }
    if (state.mode === 'story') {
      updateStoryPreview();
      return;
    }
    if (state.mode === 'team') {
      updateTeamPreview();
      return;
    }
    var type = state.type;
    var date = (dateInput && dateInput.value) || today();
    var title = titleInput ? titleInput.value.trim() : '';
    var text = textInput ? textInput.value : '';
    var tags = readTags();
    var isFanart = type === 'image' && fanartCheck && fanartCheck.checked;
    var kindLabel =
      type === 'image' ? (isFanart ? 'fanart' : 'image') : type === 'fic' ? 'fic update' : type;
    var content = '';

    if (type === 'text') {
      content =
        (title ? '<h2 class="post-title">' + esc(title) + '</h2>' : '') +
        '<div class="prose prose--post">' +
        mdBlock(text) +
        '</div>';
    } else if (type === 'quote') {
      var source = sourceInput ? sourceInput.value.trim() : '';
      content =
        '<blockquote class="quote"><p class="quote-text">“' +
        mdInline(text.trim() || 'your quote here') +
        '”</p>' +
        (source ? '<cite class="quote-source">— ' + esc(source) + '</cite>' : '') +
        '</blockquote>';
    } else if (type === 'image') {
      var alt = altInput ? altInput.value.trim() : '';
      var caption = captionInput ? captionInput.value : '';
      var previewImages = imageSrcs();
      var previewArtist = readArtist();
      content =
        (previewImages.length
          ? galleryPreview(previewImages, alt || title || 'artwork')
          : '<figure class="post-art"><div style="padding:38px 16px;text-align:center;color:var(--muted);font-size:0.85rem">choose an image to see it here</div></figure>') +
        (previewArtist
          ? '<p class="post-artist">art by <span>' + esc(previewArtist) + '</span></p>'
          : '') +
        (title ? '<h2 class="post-title">' + esc(title) + '</h2>' : '') +
        (caption.trim() ? '<div class="post-caption">' + mdBlock(caption) + '</div>' : '');
    } else if (type === 'fic') {
      var fic = findFic(ficSelect ? ficSelect.value : '');
      if (fic) {
        var note = noteInput ? noteInput.value.trim() : '';
        var noteHtml = note ? mdInline(note) : esc(fic.summary || '');
        content =
          '<div class="fic-embed">' +
          '<a class="fic-embed-cover" tabindex="-1" aria-hidden="true">' +
          (fic.cover
            ? '<img src="' + esc(fic.cover) + '" alt="">'
            : '<span class="cover-fallback">' + esc(fic.title) + '</span>') +
          '</a>' +
          '<div class="fic-embed-body">' +
          '<p class="eyebrow">' +
          esc(fic.status) +
          ' · ' +
          esc(plural(fic.chapters, 'chapter')) +
          '</p>' +
          '<h2 class="fic-embed-title">' +
          esc(fic.title) +
          '</h2>' +
          '<p class="fic-embed-note">' +
          noteHtml +
          '</p>' +
          '<span class="btn btn-small btn-primary">read it ✮</span>' +
          '</div></div>';
      } else {
        content = '<p class="empty-note">pick a story to preview this post.</p>';
      }
    }

    var tagsHtml = tags.length
      ? '<footer class="post-foot"><div class="tags">' +
        tags
          .map(function (tag) {
            return '<span class="tag tag-static">#' + esc(tag) + '</span>';
          })
          .join('') +
        '</div></footer>'
      : '';

    preview.innerHTML =
      '<article class="post post--' +
      type +
      '">' +
      '<header class="post-head">' +
      '<span class="post-kind kind-' +
      type +
      '">' +
      kindLabel +
      '</span>' +
      (pinCheck && pinCheck.checked ? '<span class="post-pin">pinned</span>' : '') +
      '<time class="post-date">' +
      esc(formatDate(date)) +
      '</time>' +
      '<span class="post-anchor" aria-hidden="true">#</span>' +
      '</header>' +
      content +
      tagsHtml +
      '</article>';
  }

  /* ---------- image handling ---------- */

  function prepareImage(file) {
    return new Promise(function (resolve, reject) {
      if (file.type === 'image/gif') {
        if (file.size > 4 * 1024 * 1024) {
          reject(new Error('That GIF is over 4 MB. Pick a smaller one.'));
          return;
        }
        resolve({ blob: file, ext: 'gif', note: '' });
        return;
      }

      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var max = 1600;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) throw new Error('Could not read that image. Try another file.');
          var scale = Math.min(1, max / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          var ctx = canvas.getContext('2d');
          if (file.type !== 'image/png' && file.type !== 'image/webp') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cw, ch);
          }
          ctx.drawImage(img, 0, 0, cw, ch);
          URL.revokeObjectURL(url);

          var outType =
            file.type === 'image/png'
              ? 'image/png'
              : file.type === 'image/webp'
                ? 'image/webp'
                : 'image/jpeg';
          var ext = outType === 'image/png' ? 'png' : outType === 'image/webp' ? 'webp' : 'jpg';

          if (!canvas.toBlob) {
            resolve({ blob: file, ext: 'jpg', note: '' });
            return;
          }

          canvas.toBlob(
            function (blob) {
              if (!blob) {
                reject(new Error('Could not process that image. Try another file.'));
                return;
              }
              if (blob.size > 4.5 * 1024 * 1024) {
                reject(new Error('That image is still large after resizing. Save it as a smaller JPG or WebP and try again.'));
                return;
              }
              resolve({
                blob: blob,
                ext: ext,
                note: scale < 1 ? 'Image resized to ' + cw + ' × ' + ch + ' px.' : '',
              });
            },
            outType,
            outType === 'image/png' ? undefined : 0.86
          );
        } catch (error) {
          URL.revokeObjectURL(url);
          reject(error);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read that image. Try another file.'));
      };
      img.src = url;
    });
  }

  function setChapterPhotoNote(message, kind) {
    if (!chapterPhotoNote) return;
    chapterPhotoNote.textContent = message || '';
    chapterPhotoNote.hidden = !message;
    chapterPhotoNote.className =
      'compose-hint' + (kind === 'error' ? ' is-error' : kind === 'ok' ? ' is-ok' : '');
  }

  function rememberChapterCursor() {
    if (!chapterTextInput) return;
    state.chapterCursor = {
      start: chapterTextInput.selectionStart,
      end: chapterTextInput.selectionEnd,
    };
  }

  function clearChapterPhotoPreviews() {
    state.chapterPhotoRun++;
    state.chapterPhotoBusy = false;
    state.chapterCursor = null;
    if (chapterPhotoInput) chapterPhotoInput.value = '';
    Object.keys(state.chapterPhotoPreviews).forEach(function (path) {
      URL.revokeObjectURL(state.chapterPhotoPreviews[path]);
    });
    state.chapterPhotoPreviews = {};
    setChapterPhotoNote('', '');
  }

  function insertChapterPhotoMarkdown(path) {
    if (!chapterTextInput) return;
    var text = chapterTextInput.value;
    var start = state.chapterCursor ? state.chapterCursor.start : text.length;
    var end = state.chapterCursor ? state.chapterCursor.end : text.length;
    start = Math.max(0, Math.min(text.length, start));
    end = Math.max(start, Math.min(text.length, end));
    var before = text.slice(0, start);
    var after = text.slice(end);
    var snippet = '![](' + path + ')';
    var lead = '';
    if (before) {
      if (/\n\n$/.test(before)) lead = '';
      else if (/\n$/.test(before)) lead = '\n';
      else lead = '\n\n';
    }
    var afterLead = (after.match(/^\n*/) || [''])[0];
    var afterRest = after.slice(afterLead.length);
    var trail = '';
    var skip = 0;
    if (!afterRest) {
      trail = '\n\n';
      skip = after.length;
    } else if (afterLead.length >= 2) {
      trail = '';
      skip = 2;
    } else if (afterLead.length === 1) {
      trail = '\n';
      skip = 1;
    } else {
      trail = '\n\n';
      skip = 0;
    }
    var head = before + lead + snippet;
    chapterTextInput.value = head + trail + after.slice(0, skip) + afterRest;
    var caret = head.length + trail.length + skip;
    chapterTextInput.focus();
    chapterTextInput.setSelectionRange(caret, caret);
    state.chapterCursor = { start: caret, end: caret };
    updatePreview();
  }

  function addChapterPhoto(file) {
    var run = ++state.chapterPhotoRun;
    state.chapterPhotoBusy = true;
    setChapterPhotoNote('preparing photo…', '');
    prepareImage(file)
      .then(function (out) {
        if (run !== state.chapterPhotoRun) return;
        setChapterPhotoNote('uploading photo…', '');
        var title = chapterTitleInput ? chapterTitleInput.value.trim() : '';
        var base = 'chapter-' + (slugify(title) || 'photo');
        var attempt = 1;
        function chooseName() {
          var name = (attempt === 1 ? base : base + '-' + attempt) + '.' + out.ext;
          return fileExists('assets/images/' + name).then(function (found) {
            if (found) {
              attempt++;
              return chooseName();
            }
            return name;
          });
        }
        return chooseName().then(function (name) {
          if (run !== state.chapterPhotoRun) return;
          var imagePath = 'assets/images/' + name;
          return uploadImageFile(
            out.blob,
            imagePath,
            'Add photo for chapter ' + (title || 'draft')
          ).then(function () {
            if (run !== state.chapterPhotoRun) return;
            var path = '/' + imagePath;
            state.chapterPhotoPreviews[path] = URL.createObjectURL(out.blob);
            insertChapterPhotoMarkdown(path);
            queueDraftSave();
            state.chapterPhotoBusy = false;
            if (chapterPhotoInput) chapterPhotoInput.value = '';
            setChapterPhotoNote(
              (out.note ? out.note + ' ' : '') + 'photo added at the cursor.',
              'ok'
            );
          });
        });
      })
      .catch(function (error) {
        if (run !== state.chapterPhotoRun) return;
        state.chapterPhotoBusy = false;
        if (chapterPhotoInput) chapterPhotoInput.value = '';
        setChapterPhotoNote(
          error && error.message ? error.message : 'Could not add that photo. Try another file.',
          'error'
        );
      });
  }

  function clearImages() {
    state.images.forEach(function (item) {
      if (item.url) {
        try {
          URL.revokeObjectURL(item.url);
        } catch (error) {}
      }
    });
    state.images = [];
  }

  function imageSrcs() {
    if (state.images.length) {
      return state.images.map(function (item) {
        return item.url;
      });
    }
    if (
      state.editing &&
      state.editing.kind === 'post' &&
      Array.isArray(state.editing.existingImages) &&
      state.editing.existingImages.length
    ) {
      return state.editing.existingImages.slice();
    }
    return [];
  }

  function galleryPreview(images, alt) {
    var count = images.length;
    var size = count === 1 ? '1' : count === 2 ? '2' : count === 3 ? '3' : count === 4 ? '4' : 'many';
    var hiddenCount = count > 6 ? count - 6 : 0;
    return (
      '<div class="post-gallery post-gallery--' +
      size +
      '" data-gallery>' +
      images
        .map(function (src, i) {
          var hidden = hiddenCount > 0 && i >= 6;
          var more = hiddenCount > 0 && i === 5;
          return (
            '<button type="button" class="post-tile' +
            (count === 5 && i === count - 1 ? ' post-tile--wide' : '') +
            (more ? ' post-tile--more' : '') +
            '" data-gallery-open data-full="' +
            esc(src) +
            '" data-alt="' +
            esc(alt) +
            '" aria-label="' +
            (more ? 'view all ' + count + ' images full size' : 'view image ' + (i + 1) + ' of ' + count + ' full size') +
            '"' +
            (hidden ? ' hidden' : '') +
            '><img src="' +
            esc(src) +
            '" alt="' +
            esc(alt) +
            '">' +
            (more ? '<span class="post-more" aria-hidden="true">+' + hiddenCount + '</span>' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function clearCover() {
    if (state.coverUrl) {
      try {
        URL.revokeObjectURL(state.coverUrl);
      } catch (error) {}
    }
    state.cover = null;
    state.coverUrl = '';
  }

  function clearPortrait() {
    if (state.portraitUrl) {
      try {
        URL.revokeObjectURL(state.portraitUrl);
      } catch (error) {}
    }
    state.portrait = null;
    state.portraitUrl = '';
  }

  /* ---------- image post artist ---------- */

  function syncArtistOtherFor(select, input) {
    if (!input) return;
    var other = !!(select && select.value === '__other');
    input.hidden = !other;
    if (!other) input.value = '';
  }

  function syncArtistOther() {
    syncArtistOtherFor(artistSelect, artistOtherInput);
  }

  function syncOcArtistOther() {
    syncArtistOtherFor(ocArtistSelect, ocArtistOtherInput);
  }

  function syncOcRequiredOthers() {
    syncArtistOtherFor(ocKindSelect, ocKindOtherInput);
    syncArtistOtherFor(ocCreatorSelect, ocCreatorOtherInput);
    syncArtistOtherFor(ocStorySelect, ocStoryOtherInput);
  }

  function capitalizeOcOther(value) {
    var text = String(value || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function readOcRequired(select, input, fallback) {
    var choice = select ? select.value : '';
    if (!choice) return '';
    if (choice === '__other') {
      return capitalizeOcOther(input ? input.value : '') || fallback;
    }
    return choice;
  }

  function readOcKind() {
    return readOcRequired(ocKindSelect, ocKindOtherInput, 'Others');
  }

  function readOcCreator() {
    return readOcRequired(ocCreatorSelect, ocCreatorOtherInput, 'Others');
  }

  function readOcStory() {
    return readOcRequired(ocStorySelect, ocStoryOtherInput, 'Others');
  }

  function restoreOcRequiredSelect(select, input, choice, otherValue) {
    if (!select) return;
    if (choice === '__other') {
      select.value = '__other';
      if (input) input.value = typeof otherValue === 'string' ? otherValue : '';
      syncArtistOtherFor(select, input);
      if (window.zayRefreshPicker) window.zayRefreshPicker(select);
      return;
    }
    fillOcField(select, typeof choice === 'string' ? choice : '');
  }

  function readArtistFor(select, input) {
    var choice = select ? select.value : '';
    if (!choice) return '';
    if (choice === '__other') {
      var name = input ? input.value.replace(/\s+/g, ' ').trim() : '';
      return name || 'Other';
    }
    return choice;
  }

  function readArtist() {
    return readArtistFor(artistSelect, artistOtherInput);
  }

  function readOcArtist() {
    return readArtistFor(ocArtistSelect, ocArtistOtherInput);
  }

  /* ---------- OC hissatsu and gimmick tables ---------- */

  function ocMoveList(kind) {
    if (!state.ocMoves) state.ocMoves = { hissatsu: [], gimmicks: [] };
    if (!state.ocMoves[kind]) state.ocMoves[kind] = [];
    return state.ocMoves[kind];
  }

  function nextOcMoveId() {
    state.ocMovesSeq = (state.ocMovesSeq || 0) + 1;
    return 'mo' + state.ocMovesSeq;
  }

  function ocMoveById(kind, id) {
    var list = ocMoveList(kind);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function trimOcMoveText(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function matchOcMoveSelect(select, value) {
    var lower = String(value || '').trim().toLowerCase();
    if (!select) return '';
    for (var i = 0; i < select.options.length; i++) {
      var optionValue = select.options[i].value;
      if (!optionValue || optionValue === '__other') continue;
      if (optionValue.toLowerCase() === lower) return optionValue;
    }
    return '';
  }

  function ocMoveKindOf(el) {
    var body = el && el.closest ? el.closest('[data-oc-move-body]') : null;
    return body ? body.getAttribute('data-oc-move-body') : '';
  }

  function updateOcMovePhoto(row, item) {
    if (!row) return;
    var box = row.querySelector('[data-move-photo]');
    var img = row.querySelector('[data-move-photo-img]');
    var url = item.url || item.image || '';
    if (box && img) {
      if (url) {
        img.src = url;
        img.alt = item.name ? item.name + ' photo' : 'photo';
        box.hidden = false;
      } else {
        img.removeAttribute('src');
        img.alt = '';
        box.hidden = true;
      }
    }
  }

  function buildOcMoveRow(kind, item) {
    var tpl = ocMoveTemplates[kind];
    var row = tpl && tpl.content ? tpl.content.firstElementChild.cloneNode(true) : null;
    if (!row) return null;
    row.setAttribute('data-move-id', item.id);
    var typeSel = row.querySelector('[data-move-field="type"]');
    var elSel = row.querySelector('[data-move-field="element"]');
    var elOther = row.querySelector('[data-move-field="elementOther"]');
    var nameInput = row.querySelector('[data-move-field="name"]');
    var descInput = row.querySelector('[data-move-field="description"]');
    if (typeSel) typeSel.value = matchOcMoveSelect(typeSel, item.type);
    if (elSel) {
      var matched = matchOcMoveSelect(elSel, item.element);
      if (matched) {
        elSel.value = matched;
        if (elOther) {
          elOther.hidden = true;
          elOther.value = '';
        }
      } else if (trimOcMoveText(item.element)) {
        elSel.value = '__other';
        if (elOther) {
          elOther.hidden = false;
          elOther.value = item.element;
        }
      } else {
        elSel.value = '';
        if (elOther) {
          elOther.hidden = true;
          elOther.value = '';
        }
      }
    }
    if (nameInput) nameInput.value = item.name || '';
    if (descInput) descInput.value = item.description || '';
    updateOcMovePhoto(row, item);
    return row;
  }

  function syncOcMoveRow(row, item) {
    var typeSel = row.querySelector('[data-move-field="type"]');
    var elSel = row.querySelector('[data-move-field="element"]');
    var elOther = row.querySelector('[data-move-field="elementOther"]');
    var nameInput = row.querySelector('[data-move-field="name"]');
    var descInput = row.querySelector('[data-move-field="description"]');
    item.type = typeSel ? typeSel.value : '';
    if (elSel && elSel.value === '__other') {
      item.element = trimOcMoveText(elOther ? elOther.value : '');
    } else {
      item.element = elSel ? elSel.value : '';
    }
    item.name = nameInput ? nameInput.value : '';
    item.description = descInput ? descInput.value : '';
    if (elOther) elOther.hidden = !(elSel && elSel.value === '__other');
  }

  function syncOcMovesFromDom() {
    ['hissatsu', 'gimmicks'].forEach(function (kind) {
      var body = ocMoveBodies[kind];
      if (!body) return;
      var rows = body.querySelectorAll('[data-move-row]');
      Array.prototype.forEach.call(rows, function (row) {
        var item = ocMoveById(kind, row.getAttribute('data-move-id'));
        if (item) syncOcMoveRow(row, item);
      });
    });
  }

  function renderOcMoves(kind) {
    var body = ocMoveBodies[kind];
    var list = ocMoveList(kind);
    if (body) {
      body.innerHTML = '';
      list.forEach(function (item) {
        var row = buildOcMoveRow(kind, item);
        if (row) body.appendChild(row);
      });
      if (window.zayUpgradePickers) window.zayUpgradePickers(body);
    }
    var wrap = root.querySelector('[data-oc-move-wrap="' + kind + '"]');
    if (wrap) wrap.hidden = !list.length;
    var empty = root.querySelector('[data-oc-move-empty="' + kind + '"]');
    if (empty) empty.hidden = !!list.length;
  }

  function clearOcMoves() {
    ['hissatsu', 'gimmicks'].forEach(function (kind) {
      ocMoveList(kind).forEach(function (item) {
        if (item.url && item.url.indexOf('blob:') === 0) {
          try {
            URL.revokeObjectURL(item.url);
          } catch (error) {}
        }
      });
    });
    state.ocMoves = { hissatsu: [], gimmicks: [] };
    state.ocMovesBusy = 0;
    renderOcMoves('hissatsu');
    renderOcMoves('gimmicks');
  }

  function fillOcMovesFromData(data) {
    clearOcMoves();
    ['hissatsu', 'gimmicks'].forEach(function (kind) {
      var raw = data && data[kind];
      var rows = [];
      if (Array.isArray(raw)) {
        raw.forEach(function (entry) {
          var row = entry;
          if (typeof entry === 'string') {
            try {
              row = JSON.parse(entry);
            } catch (error) {
              row = null;
            }
          }
          if (!row || typeof row !== 'object' || Array.isArray(row)) return;
          var type = trimOcMoveText(row.type);
          var image = trimOcMoveText(row.image);
          var name = trimOcMoveText(row.name).slice(0, 100);
          var element = trimOcMoveText(row.element).slice(0, 60);
          var description = String(row.description || '').trim();
          if (!type && !image && !name && !element && !description) return;
          rows.push({
            id: nextOcMoveId(),
            type: type,
            image: image,
            url: image,
            blob: null,
            ext: '',
            name: name,
            element: element,
            description: description,
          });
        });
      }
      state.ocMoves[kind] = rows;
      renderOcMoves(kind);
    });
  }

  function addOcMoveRow(kind) {
    syncOcMovesFromDom();
    var item = {
      id: nextOcMoveId(),
      type: '',
      image: '',
      url: '',
      blob: null,
      ext: '',
      name: '',
      element: '',
      description: '',
    };
    ocMoveList(kind).push(item);
    renderOcMoves(kind);
    var body = ocMoveBodies[kind];
    var row = body ? body.querySelector('[data-move-id="' + item.id + '"]') : null;
    var focusEl = row ? row.querySelector('.picker-btn') || row.querySelector('[data-move-field="name"]') : null;
    if (focusEl) focusEl.focus();
    updatePreview();
    queueDraftSave();
  }

  function removeOcMoveRow(kind, id) {
    syncOcMovesFromDom();
    var list = ocMoveList(kind);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== id) continue;
      var item = list[i];
      if (item.url && item.url.indexOf('blob:') === 0) {
        try {
          URL.revokeObjectURL(item.url);
        } catch (error) {}
      }
      list.splice(i, 1);
      break;
    }
    setFormMsg('', '');
    renderOcMoves(kind);
    updatePreview();
    queueDraftSave();
  }

  function handleOcMoveFile(row, input) {
    var kind = ocMoveKindOf(row);
    var item = ocMoveById(kind, row.getAttribute('data-move-id'));
    if (!item) return;
    var file = input.files && input.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setFormMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
      input.value = '';
      return;
    }
    item.photoRun = (item.photoRun || 0) + 1;
    var token = item.photoRun;
    state.ocMovesBusy = (state.ocMovesBusy || 0) + 1;
    setFormMsg('preparing photo…', '');
    prepareImage(file)
      .then(function (out) {
        state.ocMovesBusy = Math.max(0, (state.ocMovesBusy || 1) - 1);
        var still = ocMoveById(kind, item.id);
        if (!still || still.photoRun !== token) {
          if (still) input.value = '';
          return;
        }
        if (still.url && still.url.indexOf('blob:') === 0) {
          try {
            URL.revokeObjectURL(still.url);
          } catch (error) {}
        }
        still.blob = out.blob;
        still.ext = out.ext;
        still.url = URL.createObjectURL(out.blob);
        still.image = '';
        input.value = '';
        updateOcMovePhoto(row, still);
        setFormMsg(out.note || '', '');
        updatePreview();
        queueDraftSave();
      })
      .catch(function (error) {
        state.ocMovesBusy = Math.max(0, (state.ocMovesBusy || 1) - 1);
        input.value = '';
        setFormMsg(
          error && error.message ? error.message : 'Could not read that image. Try another file.',
          'error'
        );
      });
  }

  function removeOcMovePhoto(kind, id, row) {
    syncOcMovesFromDom();
    var item = ocMoveById(kind, id);
    if (!item) return;
    if (item.url && item.url.indexOf('blob:') === 0) {
      try {
        URL.revokeObjectURL(item.url);
      } catch (error) {}
    }
    item.blob = null;
    item.ext = '';
    item.url = '';
    item.image = '';
    var input = row ? row.querySelector('[data-move-field="photo"]') : null;
    if (input) input.value = '';
    syncOcMoveRow(row, item);
    updateOcMovePhoto(row, item);
    updatePreview();
    queueDraftSave();
  }

  function ocMovePhotoPending(item) {
    return !!(item && (item.blob || (item.url && item.url.indexOf('blob:') === 0)));
  }

  function ocMovesSnapshot(kind) {
    var rows = [];
    ocMoveList(kind).forEach(function (item) {
      var type = trimOcMoveText(item.type);
      var name = trimOcMoveText(item.name);
      var element = trimOcMoveText(item.element);
      var description = String(item.description || '').trim();
      var image = item.image || '';
      if (!type && !name && !element && !description && !image && !ocMovePhotoPending(item)) return;
      if (!type || !name) return;
      rows.push({ type: type, image: image, name: name, element: element, description: description });
    });
    return rows;
  }

  function collectOcMovesForSave() {
    syncOcMovesFromDom();
    var error = '';
    ['hissatsu', 'gimmicks'].forEach(function (kind) {
      ocMoveList(kind).forEach(function (item) {
        var type = trimOcMoveText(item.type);
        var name = trimOcMoveText(item.name);
        var element = trimOcMoveText(item.element);
        var description = String(item.description || '').trim();
        if (!type && !name && !element && !description && !item.image && !ocMovePhotoPending(item)) return;
        if (!type || !name) {
          if (!error) {
            error = 'Fill in the type and name for every hissatsu and gimmick row, or remove the empty row.';
          }
        }
      });
    });
    return {
      error: error,
      hissatsu: ocMovesSnapshot('hissatsu'),
      gimmicks: ocMovesSnapshot('gimmicks'),
    };
  }

  function ocMovesDraftList(kind) {
    syncOcMovesFromDom();
    return ocMoveList(kind)
      .map(function (item) {
        return {
          type: trimOcMoveText(item.type),
          image: item.image || '',
          name: item.name || '',
          element: item.element || '',
          description: item.description || '',
        };
      })
      .filter(function (row) {
        return !!(row.type || row.image || row.name || row.element || row.description);
      });
  }

  function ocMoveOptionIcon(kind, field, value) {
    var tpl = ocMoveTemplates[kind];
    if (!tpl || !tpl.content) return '';
    var select = tpl.content.querySelector('[data-move-field="' + field + '"]');
    if (!select) return '';
    var lower = String(value || '').trim().toLowerCase();
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value.toLowerCase() === lower) {
        return select.options[i].getAttribute('data-icon') || '';
      }
    }
    return '';
  }

  function ocMovesPreviewHtml() {
    syncOcMovesFromDom();
    return ['hissatsu', 'gimmicks']
      .map(function (kind) {
        var items = ocMoveList(kind).filter(function (item) {
          return (
            item.type ||
            item.image ||
            item.url ||
            ocMovePhotoPending(item) ||
            trimOcMoveText(item.name) ||
            item.element ||
            String(item.description || '').trim()
          );
        });
        if (!items.length) return '';
        var heading = kind === 'gimmicks' ? 'Gimmicks' : 'Hissatsu';
        var rows = items
          .map(function (item) {
            var type = trimOcMoveText(item.type);
            var name = trimOcMoveText(item.name);
            var element = trimOcMoveText(item.element);
            var description = String(item.description || '').trim();
            var typeIcon = ocMoveOptionIcon(kind, 'type', type);
            var elIcon = ocMoveOptionIcon(kind, 'element', element);
            var photoUrl = item.url || item.image || '';
            return (
              '<tr>' +
              '<td data-label="type">' +
              (type
                ? typeIcon
                  ? '<span class="oc-move-type"><img src="' +
                    esc(typeIcon) +
                    '" alt=""><span class="oc-move-type-label">' +
                    esc(type) +
                    '</span></span>'
                  : '<span class="oc-move-type-label">' + esc(type) + '</span>'
                : '—') +
              '</td>' +
              '<td data-label="photo">' +
              (photoUrl
                ? '<span class="oc-move-photo"><img src="' + esc(photoUrl) + '" alt=""></span>'
                : '—') +
              '</td>' +
              '<td data-label="name">' +
              esc(name || '—') +
              '</td>' +
              '<td data-label="element">' +
              (element
                ? elIcon
                  ? '<span class="fact-icon"><img src="' +
                    esc(elIcon) +
                    '" alt=""><span>' +
                    esc(element) +
                    '</span></span>'
                  : esc(element)
                : '—') +
              '</td>' +
              '<td data-label="description" class="oc-move-desc">' +
              esc(description || '—') +
              '</td>' +
              '</tr>'
            );
          })
          .join('');
        return (
          '<section class="oc-moves oc-moves--' +
          kind +
          '"><h2 class="oc-gallery-title">' +
          heading +
          ' <span class="section-count">' +
          items.length +
          '</span></h2><div class="oc-moves-wrap"><table class="oc-moves-table"><thead><tr><th>type</th><th>photo</th><th>name</th><th>element</th><th>description</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div></section>'
        );
      })
      .join('');
  }

  /* ---------- OC wiki gallery ---------- */

  function nextGalleryId() {
    state.gallerySeq = (state.gallerySeq || 0) + 1;
    return 'g' + state.gallerySeq;
  }

  function ocGallerySlugList() {
    return (state.gallery || [])
      .filter(function (item) {
        return item.kind === 'post' && item.slug;
      })
      .map(function (item) {
        return item.slug;
      });
  }

  function ocGalleryLabel(item, index) {
    if (item.kind === 'post') {
      return 'feed post: ' + (item.title || item.slug);
    }
    if (item.kind === 'image') {
      return 'photo: ' + String(item.path || '').split('/').pop();
    }
    return 'photo: ' + (item.name || 'image ' + (index + 1));
  }

  function syncOcGallery() {
    var items = state.gallery || [];
    if (ocGalleryNote) {
      var note = '';
      if (state.galleryBusy) note = 'preparing gallery images…';
      else if (items.length) note = items.length + ' of 10 images in the gallery';
      if (items.length >= 10) note = 'the gallery is full (10 of 10 images).';
      ocGalleryNote.textContent = note;
      ocGalleryNote.hidden = !note;
      ocGalleryNote.className = 'compose-hint' + (items.length >= 10 ? ' is-error' : '');
    }
    if (!ocGalleryList) return;
    ocGalleryList.innerHTML = '';
    ocGalleryList.hidden = !items.length;
    items.forEach(function (item, index) {
      var li = document.createElement('li');
      li.className = 'compose-oc-gallery-item';
      if (item.url) {
        var img = document.createElement('img');
        img.className = 'compose-oc-gallery-thumb';
        img.src = item.url;
        img.alt = '';
        li.appendChild(img);
      } else {
        var ph = document.createElement('span');
        ph.className = 'compose-oc-gallery-thumb compose-oc-gallery-thumb--empty';
        ph.textContent = '#' + (index + 1);
        li.appendChild(ph);
      }
      var nameEl = document.createElement('span');
      nameEl.className = 'compose-oc-gallery-name';
      nameEl.textContent = ocGalleryLabel(item, index);
      li.appendChild(nameEl);
      var capInput = document.createElement('input');
      capInput.type = 'text';
      capInput.className = 'compose-input compose-oc-gallery-caption';
      capInput.maxLength = 150;
      capInput.placeholder = 'caption (optional)';
      capInput.value = typeof item.caption === 'string' ? item.caption : '';
      capInput.setAttribute('data-oc-gallery-caption', item.id);
      capInput.setAttribute('aria-label', 'caption for ' + ocGalleryLabel(item, index));
      li.appendChild(capInput);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'link-btn';
      remove.setAttribute('data-oc-gallery-remove', item.id);
      remove.textContent = 'remove';
      li.appendChild(remove);
      ocGalleryList.appendChild(li);
    });
  }

  function clearOcGallery() {
    (state.gallery || []).forEach(function (item) {
      if (item.kind === 'new' && item.url) {
        try {
          URL.revokeObjectURL(item.url);
        } catch (error) {}
      }
    });
    state.gallery = [];
    state.galleryBusy = 0;
    if (ocGalleryInput) ocGalleryInput.value = '';
    syncOcGallery();
  }

  function resolveGalleryPostItems() {
    var posts = state.galleryPosts || [];
    (state.gallery || []).forEach(function (item) {
      if (item.kind !== 'post') return;
      for (var i = 0; i < posts.length; i++) {
        if (posts[i].slug === item.slug) {
          item.url = posts[i].image || item.url || '';
          item.title = posts[i].title || item.title || '';
          break;
        }
      }
    });
  }

  function fillGalleryPostSelect() {
    if (!ocGalleryPostSelect) return;
    var posts = state.galleryPosts || [];
    var current = ocGalleryPostSelect.value;
    if (!posts.length) {
      ocGalleryPostSelect.innerHTML = '<option value="">no image posts yet</option>';
      return;
    }
    ocGalleryPostSelect.innerHTML =
      '<option value="">choose an image post…</option>' +
      posts
        .map(function (post) {
          return '<option value="' + esc(post.slug) + '">' + esc(post.label) + '</option>';
        })
        .join('');
    if (
      current &&
      posts.some(function (post) {
        return post.slug === current;
      })
    ) {
      ocGalleryPostSelect.value = current;
    }
  }

  function loadGalleryPosts() {
    if (!ocGalleryPostSelect || !state.token) return;
    if (state.galleryPosts) {
      resolveGalleryPostItems();
      fillGalleryPostSelect();
      syncOcGallery();
      return;
    }
    if (state.galleryPostsLoading) return;
    state.galleryPostsLoading = true;
    ocGalleryPostSelect.innerHTML = '<option value="">loading image posts…</option>';
    api('/repos/' + REPO + '/contents/content/posts?ref=' + encodeURIComponent(BRANCH))
      .then(function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(apiError(res));
        var files = (res.data || [])
          .filter(function (entry) {
            return entry && entry.type === 'file' && /\.json$/i.test(entry.name);
          })
          .sort(function (a, b) {
            return b.name.localeCompare(a.name);
          });
        return Promise.all(
          files.map(function (entry) {
            return api(
              '/repos/' + REPO + '/contents/' + encodeURI(entry.path) + '?ref=' + encodeURIComponent(BRANCH)
            ).then(function (fileRes) {
              if (!fileRes.ok) return null;
              var data = null;
              try {
                data = JSON.parse(
                  b64ToUtf8(
                    fileRes.data && typeof fileRes.data.content === 'string' ? fileRes.data.content : ''
                  )
                );
              } catch (error) {
                data = null;
              }
              if (!data || data.type !== 'image') return null;
              var image =
                (Array.isArray(data.images) && data.images.length ? data.images[0] : data.image) || '';
              if (!image) return null;
              return {
                slug: entry.name.replace(/\.json$/i, ''),
                image: image,
                title: data.title || '',
                caption: data.caption || '',
                label: postSummary(data, entry.name),
              };
            });
          })
        );
      })
      .then(function (items) {
        state.galleryPostsLoading = false;
        state.galleryPosts = items.filter(Boolean);
        resolveGalleryPostItems();
        fillGalleryPostSelect();
        syncOcGallery();
        updatePreview();
      })
      .catch(function (error) {
        state.galleryPostsLoading = false;
        if (ocGalleryPostSelect) {
          ocGalleryPostSelect.innerHTML = '<option value="">could not load image posts</option>';
        }
        setFormMsg(
          error && error.message ? error.message : 'Could not load feed posts from GitHub.',
          'error'
        );
      });
  }

  function addGalleryPost() {
    if (!ocGalleryPostSelect) return;
    var slug = ocGalleryPostSelect.value;
    if (!slug) {
      setFormMsg('Pick an image post to add to the gallery.', 'error');
      return;
    }
    if ((state.gallery || []).length >= 10) {
      setFormMsg('The gallery can hold up to 10 images. Remove one first.', 'error');
      return;
    }
    var posts = state.galleryPosts || [];
    var post = null;
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].slug === slug) post = posts[i];
    }
    if (!post) {
      setFormMsg('Could not find that post. Reload the page and try again.', 'error');
      return;
    }
    var exists = (state.gallery || []).some(function (item) {
      return item.kind === 'post' && item.slug === slug;
    });
    if (exists) {
      setFormMsg('That post is already in the gallery.', 'error');
      return;
    }
    state.gallery.push({
      id: nextGalleryId(),
      kind: 'post',
      slug: slug,
      url: post.image,
      title: post.title || '',
      caption: '',
    });
    ocGalleryPostSelect.value = '';
    setFormMsg('', '');
    syncOcGallery();
    updatePreview();
    queueDraftSave();
  }

  function ocGalleryPreviewHtml() {
    var items = (state.gallery || []).filter(function (item) {
      return !!item.url;
    });
    if (!items.length) return '';
    return (
      '<section class="oc-gallery">' +
      '<h2 class="oc-gallery-title">gallery <span class="section-count">' +
      state.gallery.length +
      '</span></h2>' +
      '<div class="oc-gallery-grid">' +
      items
        .map(function (item) {
          var alt = item.kind === 'post' ? item.title || 'feed post' : item.name || 'gallery image';
          var cap = String(item.caption || '').trim();
          return (
            '<figure class="oc-gallery-item"><span class="oc-gallery-tile"><img src="' +
            esc(item.url) +
            '" alt="' +
            esc(alt) +
            '"></span>' +
            (cap ? '<figcaption class="oc-gallery-cap">' + esc(cap) + '</figcaption>' : '') +
            '</figure>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }

  /* ---------- edit and delete ---------- */

  function postKindLabel(data) {
    var type = data.type || 'text';
    if (type === 'image') {
      return Array.isArray(data.tags) && data.tags.indexOf('fanart') !== -1 ? 'fanart' : 'image';
    }
    if (type === 'fic') return 'fic update';
    return type;
  }

  function postSummary(data, name) {
    var type = data.type || 'text';
    var text = '';
    if (type === 'fic') text = data.note || '';
    else if (type === 'image') text = data.title || data.caption || '';
    else if (type === 'quote') text = data.text || '';
    else text = data.title || data.text || '';
    text = String(text)
      .replace(/[*_`#>\[\]()]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length > 48) text = text.slice(0, 47) + '…';
    return (
      (data.date || '') +
      ' · ' +
      postKindLabel(data) +
      (text ? ' — ' + text : ' — ' + String(name || '').replace(/\.json$/, ''))
    );
  }

  function chapterLabelFromFile(name) {
    return String(name || '')
      .replace(/\.md$/i, '')
      .replace(/^(\d+)-?/, '$1 · ')
      .replace(/-/g, ' ');
  }

  function selectedManagePost() {
    var items = state.managePosts || [];
    var value = managePostSelect ? managePostSelect.value : '';
    for (var i = 0; i < items.length; i++) {
      if (items[i].path === value) return items[i];
    }
    return null;
  }

  function fillManagePosts() {
    if (!managePostSelect) return;
    var items = state.managePosts || [];
    if (!items.length) {
      managePostSelect.innerHTML = '<option value="">no posts yet</option>';
      return;
    }
    var current = managePostSelect.value;
    managePostSelect.innerHTML = items
      .map(function (item) {
        return (
          '<option value="' +
          esc(item.path) +
          '">' +
          esc(postSummary(item.data, item.name)) +
          '</option>'
        );
      })
      .join('');
    if (current && items.some(function (item) { return item.path === current; })) {
      managePostSelect.value = current;
    }
  }

  function loadManagePosts() {
    if (!managePostSelect) return;
    if (state.managePosts && state.managePosts.length) {
      fillManagePosts();
      updatePreview();
      return;
    }
    managePostSelect.innerHTML = '<option value="">loading posts…</option>';
    api('/repos/' + REPO + '/contents/content/posts?ref=' + encodeURIComponent(BRANCH))
      .then(function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(apiError(res));
        var files = (res.data || [])
          .filter(function (entry) {
            return entry && entry.type === 'file' && /\.json$/i.test(entry.name);
          })
          .sort(function (a, b) {
            return b.name.localeCompare(a.name);
          });
        return Promise.all(
          files.map(function (entry) {
            return api(
              '/repos/' + REPO + '/contents/' + encodeURI(entry.path) + '?ref=' + encodeURIComponent(BRANCH)
            ).then(function (fileRes) {
              if (!fileRes.ok) return null;
              var text = b64ToUtf8(
                fileRes.data && typeof fileRes.data.content === 'string' ? fileRes.data.content : ''
              );
              var data = null;
              try {
                data = JSON.parse(text);
              } catch (error) {
                data = null;
              }
              return {
                path: entry.path,
                name: entry.name,
                sha: (fileRes.data && fileRes.data.sha) || entry.sha,
                data: data || {},
              };
            });
          })
        );
      })
      .then(function (items) {
        state.managePosts = items.filter(Boolean);
        fillManagePosts();
        updatePreview();
      })
      .catch(function (error) {
        state.managePosts = null;
        managePostSelect.innerHTML = '<option value="">could not load posts</option>';
        setFormMsg(error && error.message ? error.message : 'Could not load posts from GitHub.', 'error');
      });
  }

  function loadManageChapters() {
    if (!manageChapterSelect || !manageStorySelect) return;
    var slug = manageStorySelect.value;
    if (!slug) {
      manageChapterSelect.innerHTML = '<option value="">no stories yet</option>';
      return;
    }
    manageChapterSelect.innerHTML = '<option value="">loading chapters…</option>';
    api(
      '/repos/' + REPO + '/contents/' + encodeURI('content/fics/' + slug + '/chapters') + '?ref=' + encodeURIComponent(BRANCH)
    )
      .then(function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(apiError(res));
        return (res.data || [])
          .filter(function (entry) {
            return entry && entry.type === 'file' && /\.md$/i.test(entry.name);
          })
          .sort(function (a, b) {
            return a.name.localeCompare(b.name);
          });
      })
      .then(function (files) {
        state.manageChapters = files.map(function (entry) {
          return { name: entry.name, path: entry.path, sha: entry.sha };
        });
        var current = manageChapterSelect.value;
        if (!files.length) {
          manageChapterSelect.innerHTML = '<option value="">no chapters yet</option>';
        } else {
          manageChapterSelect.innerHTML = files
            .map(function (entry) {
              return (
                '<option value="' +
                esc(entry.name) +
                '">' +
                esc(chapterLabelFromFile(entry.name)) +
                '</option>'
              );
            })
            .join('');
          if (current && files.some(function (file) { return file.name === current; })) {
            manageChapterSelect.value = current;
          }
        }
        updatePreview();
      })
      .catch(function (error) {
        state.manageChapters = [];
        manageChapterSelect.innerHTML = '<option value="">could not load chapters</option>';
        setFormMsg(error && error.message ? error.message : 'Could not load chapters from GitHub.', 'error');
      });
  }

    function selectedManageOc() {
    var items = state.manageOcs || [];
    var value = manageOcSelect ? manageOcSelect.value : '';
    for (var i = 0; i < items.length; i++) {
      if (items[i].name === value) return items[i];
    }
    return null;
  }

  function ocLabelFromFile(name) {
    return String(name || '')
      .replace(/\.md$/i, '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
  }

  function manageOcMeta(item) {
    var slug = String((item && item.name) || '').replace(/\.md$/i, '');
    for (var i = 0; i < teamOcs.length; i++) {
      if (teamOcs[i] && teamOcs[i].slug === slug) return teamOcs[i];
    }
    return null;
  }

  function ocPickerIcon(group, value) {
    var select = root.querySelector('select[data-oc-choice="' + group + '"]');
    if (!select || !value) return '';
    var lower = String(value).trim().toLowerCase();
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value.toLowerCase() === lower) {
        return select.options[i].getAttribute('data-icon') || '';
      }
    }
    return '';
  }

  function refreshManageOcPicker() {
    if (manageOcSelect && window.zayRefreshPicker) window.zayRefreshPicker(manageOcSelect);
  }

  function fillManageOcs() {
    if (!manageOcSelect) return;
    var items = state.manageOcs || [];
    if (!items.length) {
      manageOcSelect.innerHTML = '<option value="">no characters yet</option>';
      refreshManageOcPicker();
      return;
    }
    var current = manageOcSelect.value;
    manageOcSelect.innerHTML = items
      .map(function (item) {
        var meta = manageOcMeta(item);
        var label = meta && meta.name ? meta.name : ocLabelFromFile(item.name);
        if (!meta) return '<option value="' + esc(item.name) + '">' + esc(label) + '</option>';
        var pos = meta.position || '';
        var el = meta.element || '';
        var posIcon = ocPickerIcon('position', pos);
        var elIcon = ocPickerIcon('element', el);
        return (
          '<option value="' +
          esc(item.name) +
          '" data-portrait="' +
          esc(meta.portrait || '') +
          '" data-pos="' +
          esc(pos) +
          '"' +
          (posIcon ? ' data-pos-icon="' + esc(posIcon) + '"' : '') +
          ' data-el="' +
          esc(el) +
          '"' +
          (elIcon ? ' data-el-icon="' + esc(elIcon) + '"' : '') +
          '>' +
          esc(label) +
          '</option>'
        );
      })
      .join('');
    if (current && items.some(function (item) { return item.name === current; })) {
      manageOcSelect.value = current;
    }
    refreshManageOcPicker();
  }

  function loadManageOcs() {
    if (!manageOcSelect) return;
    if (state.manageOcs && state.manageOcs.length) {
      fillManageOcs();
      updatePreview();
      return;
    }
    manageOcSelect.innerHTML = '<option value="">loading characters…</option>';
    refreshManageOcPicker();
    api('/repos/' + REPO + '/contents/content/ocs?ref=' + encodeURIComponent(BRANCH))
      .then(function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(apiError(res));
        return (res.data || [])
          .filter(function (entry) {
            return entry && entry.type === 'file' && /\.md$/i.test(entry.name);
          })
          .sort(function (a, b) {
            return a.name.localeCompare(b.name);
          });
      })
      .then(function (files) {
        state.manageOcs = files.map(function (entry) {
          return { name: entry.name, path: entry.path, sha: entry.sha };
        });
        fillManageOcs();
        updatePreview();
      })
      .catch(function (error) {
        state.manageOcs = null;
        manageOcSelect.innerHTML = '<option value="">could not load characters</option>';
        refreshManageOcPicker();
        setFormMsg(error && error.message ? error.message : 'Could not load characters from GitHub.', 'error');
      });
  }

  function selectedManageTeam() {
    var items = state.manageTeams || [];
    var value = manageTeamSelect ? manageTeamSelect.value : '';
    for (var i = 0; i < items.length; i++) {
      if (items[i].path === value) return items[i];
    }
    return null;
  }

  function teamLabelFromFile(name) {
    return String(name || '')
      .replace(/\.json$/i, '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
  }

  function teamItemLabel(item) {
    var data = item && item.data ? item.data : {};
    return String(data.name || '').trim() || teamLabelFromFile(item && item.name);
  }

  function fillManageTeams() {
    if (!manageTeamSelect) return;
    var items = state.manageTeams || [];
    if (!items.length) {
      manageTeamSelect.innerHTML = '<option value="">no teams yet</option>';
      return;
    }
    var current = manageTeamSelect.value;
    manageTeamSelect.innerHTML = items
      .map(function (item) {
        return (
          '<option value="' +
          esc(item.path) +
          '">' +
          esc(teamItemLabel(item)) +
          '</option>'
        );
      })
      .join('');
    if (current && items.some(function (item) { return item.path === current; })) {
      manageTeamSelect.value = current;
    }
  }

  function loadManageTeams() {
    if (!manageTeamSelect) return;
    if (state.manageTeams && state.manageTeams.length) {
      fillManageTeams();
      updatePreview();
      return;
    }
    manageTeamSelect.innerHTML = '<option value="">loading teams…</option>';
    api('/repos/' + REPO + '/contents/content/teams?ref=' + encodeURIComponent(BRANCH))
      .then(function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(apiError(res));
        return (res.data || [])
          .filter(function (entry) {
            return entry && entry.type === 'file' && /\.json$/i.test(entry.name);
          })
          .sort(function (a, b) {
            return a.name.localeCompare(b.name);
          });
      })
      .then(function (files) {
        return Promise.all(
          files.map(function (entry) {
            return api(
              '/repos/' + REPO + '/contents/' + encodeURI(entry.path) + '?ref=' + encodeURIComponent(BRANCH)
            ).then(function (fileRes) {
              if (!fileRes.ok) return null;
              var text = b64ToUtf8(
                fileRes.data && typeof fileRes.data.content === 'string' ? fileRes.data.content : ''
              );
              var data = null;
              try {
                data = JSON.parse(text);
              } catch (error) {
                data = null;
              }
              return {
                path: entry.path,
                name: entry.name,
                sha: (fileRes.data && fileRes.data.sha) || entry.sha,
                data: data && typeof data === 'object' && !Array.isArray(data) ? data : {},
              };
            });
          })
        );
      })
      .then(function (items) {
        state.manageTeams = items.filter(Boolean);
        fillManageTeams();
        updatePreview();
      })
      .catch(function (error) {
        state.manageTeams = null;
        manageTeamSelect.innerHTML = '<option value="">could not load teams</option>';
        setFormMsg(error && error.message ? error.message : 'Could not load teams from GitHub.', 'error');
      });
  }

  function resetDeleteConfirm() {
    state.pendingDelete = '';
    if (deletePostBtn) {
      deletePostBtn.textContent = 'delete post';
      deletePostBtn.classList.remove('is-armed');
    }
    if (deleteChapterBtn) {
      deleteChapterBtn.textContent = 'delete chapter';
      deleteChapterBtn.classList.remove('is-armed');
    }
    if (deleteOcBtn) {
      deleteOcBtn.textContent = 'delete character';
      deleteOcBtn.classList.remove('is-armed');
    }
    if (deleteMiscBtn) {
      deleteMiscBtn.textContent = 'delete misc page';
      deleteMiscBtn.classList.remove('is-armed');
    }
    if (deleteTeamBtn) {
      deleteTeamBtn.textContent = 'delete team';
      deleteTeamBtn.classList.remove('is-armed');
    }
  }

  function onEnterManage() {
    setFormMsg('', '');
    if (state.manageKind === 'chapter') loadManageChapters();
    else if (state.manageKind === 'oc') loadManageOcs();
    else if (state.manageKind === 'misc') loadManageMisc();
    else if (state.manageKind === 'team') loadManageTeams();
    else if (state.manageKind === 'story') updatePreview();
    else loadManagePosts();
  }

  function setManageKind(kind, skipReload) {
    state.manageKind = kind;
    manageKindButtons.forEach(function (button) {
      var on = button.getAttribute('data-manage-kind') === kind;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    manageBodies.forEach(function (el) {
      el.hidden = el.getAttribute('data-manage-body') !== kind;
    });
    resetDeleteConfirm();
    setFormMsg('', '');
    if (!skipReload) {
      if (kind === 'chapter') loadManageChapters();
      else if (kind === 'oc') loadManageOcs();
      else if (kind === 'misc') loadManageMisc();
      else if (kind === 'team') loadManageTeams();
      else if (kind === 'story') {
        /* story choices are already in the page */
      } else loadManagePosts();
    }
    updatePreview();
  }

  function updateManagePreview() {
    if (!preview) return;
    var kind = state.manageKind;
    var text = 'choose a post, chapter, character, misc page, story, or team.';
    if (kind === 'post') {
      var item = selectedManagePost();
      if (item) text = postSummary(item.data, item.name);
    } else if (kind === 'oc') {
      var ocItem = selectedManageOc();
      if (ocItem) text = ocLabelFromFile(ocItem.name) + ' · wiki character';
    } else if (kind === 'misc') {
      var miscItem = selectedManageMisc();
      if (miscItem) text = miscLabelFromFile(miscItem.name) + ' · misc wiki page';
    } else if (kind === 'team') {
      var teamItem = selectedManageTeam();
      if (teamItem) text = teamItemLabel(teamItem) + ' · football team';
    } else if (kind === 'story') {
      var storySlug = manageFicSelect ? manageFicSelect.value : '';
      var storyFic = storySlug ? findFic(storySlug) : null;
      if (storyFic) text = storyFic.title + ' · story details';
    } else {
      var slug = manageStorySelect ? manageStorySelect.value : '';
      var fic = slug ? findFic(slug) : null;
      var file = manageChapterSelect ? manageChapterSelect.value : '';
      if (fic && file) text = chapterLabelFromFile(file) + ' · ' + fic.title;
      else if (fic) text = fic.title + ' · choose a chapter';
    }
    preview.innerHTML =
      '<article class="post post--chapter">' +
      '<header class="post-head">' +
      '<span class="post-kind">manage</span>' +
      '<time class="post-date">' +
      (kind === 'chapter' ? 'chapter' : kind === 'oc' ? 'character' : kind === 'misc' ? 'misc page' : kind === 'team' ? 'team' : kind === 'story' ? 'story' : 'post') +
      '</time>' +
      '</header>' +
      '<div class="prose prose--post"><p>' +
      esc(text) +
      '</p></div>' +
      '</article>';
  }

  function showEditingBanner(label) {
    if (modesFieldset) modesFieldset.hidden = true;
    if (editingBanner) editingBanner.hidden = false;
    if (editingLabel) editingLabel.textContent = label;
    updatePublishLabel();
  }

  function hideEditingBanner() {
    if (modesFieldset) modesFieldset.hidden = false;
    if (editingBanner) editingBanner.hidden = true;
  }

  function applyEditPostItem(item) {
    var data = item.data || {};
    var type = ['text', 'quote', 'image', 'fic'].indexOf(data.type) === -1 ? 'text' : data.type;
    var existingImages =
      Array.isArray(data.images) && data.images.length
        ? data.images.slice()
        : data.image
          ? [data.image]
          : [];
    state.editing = {
      kind: 'post',
      path: item.path,
      sha: item.sha,
      existingImages: existingImages,
    };
    resetDeleteConfirm();
    setMode('post');
    if (dateInput) dateInput.value = data.date || today();
    if (titleInput) titleInput.value = data.title || '';
    if (textInput) textInput.value = data.text || '';
    if (sourceInput) sourceInput.value = data.source || '';
    if (noteInput) noteInput.value = data.note || '';
    if (altInput) altInput.value = data.alt || '';
    if (captionInput) captionInput.value = data.caption || '';
    var savedArtist = typeof data.artist === 'string' ? data.artist.trim() : '';
    if (artistSelect) {
      artistSelect.value =
        savedArtist === 'Rue' || savedArtist === 'Crisis' ? savedArtist : savedArtist ? '__other' : '';
    }
    if (artistOtherInput) {
      artistOtherInput.value =
        savedArtist && savedArtist !== 'Rue' && savedArtist !== 'Crisis' && savedArtist !== 'Other'
          ? savedArtist
          : '';
    }
    syncArtistOther();
    if (tagsInput) tagsInput.value = Array.isArray(data.tags) ? data.tags.join(', ') : '';
    if (fanartCheck) {
      fanartCheck.checked =
        type === 'image' && Array.isArray(data.tags) && data.tags.indexOf('fanart') !== -1;
    }
    if (pinCheck) pinCheck.checked = !!data.pinned;
    if (ficSelect && type === 'fic') ficSelect.value = data.fic || '';
    if (imageInput) imageInput.value = '';
    clearImages();
    setType(type);
    setFormMsg('', '');
    showEditingBanner('editing post: ' + postSummary(data, item.name));
    restoreEditDraft(currentDraftKey());
    updatePreview();
  }

  function enterEditPost() {
    var item = selectedManagePost();
    if (!item) {
      setFormMsg('Pick a post first.', 'error');
      return;
    }
    applyEditPostItem(item);
  }

  function openEditPostPath(path) {
    var name = path.split('/').pop() || path;
    return getFile(path)
      .then(function (fileData) {
        if (!fileData) throw new Error('Could not find that post file.');
        var data;
        try {
          data = JSON.parse(fileData.text);
        } catch (error) {
          throw new Error('That post file has a format problem.');
        }
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('That post file has a format problem.');
        }
        applyEditPostItem({ path: path, sha: fileData.sha, name: name, data: data });
        return true;
      })
      .catch(function (error) {
        setFormMsg(error && error.message ? error.message : 'Could not load that post.', 'error');
        return false;
      });
  }

  function openEditChapterFile(slug, file) {
    var fic = slug ? findFic(slug) : null;
    if (!fic) {
      setFormMsg('Pick a story first.', 'error');
      return Promise.resolve(false);
    }
    if (!file) {
      setFormMsg('Pick a chapter first.', 'error');
      return Promise.resolve(false);
    }
    var path = 'content/fics/' + slug + '/chapters/' + file;
    state.loadingEdit = true;
    setFormMsg('loading chapter…', '');
    return getFile(path)
      .then(function (fileData) {
        state.loadingEdit = false;
        if (!fileData) throw new Error('Could not find that chapter file.');
        var parsed = parseChapter(fileData.text);
        state.editing = {
          kind: 'chapter',
          path: path,
          sha: fileData.sha,
          ficSlug: slug,
          chapterFile: file,
        };
        resetDeleteConfirm();
        setMode('story');
        if (storySelect) {
          storySelect.value = slug;
          storySelect.disabled = true;
        }
        syncStoryFields();
        if (chapterTitleInput) chapterTitleInput.value = parsed.title || chapterLabelFromFile(file);
        if (chapterTextInput) chapterTextInput.value = parsed.body || '';
        clearChapterPhotoPreviews();
        setFormMsg('', '');
        showEditingBanner(
          'editing chapter: ' + (parsed.title || chapterLabelFromFile(file)) + ' · ' + fic.title
        );
        restoreEditDraft(currentDraftKey());
        updatePreview();
        return true;
      })
      .catch(function (error) {
        state.loadingEdit = false;
        setFormMsg(error && error.message ? error.message : 'Could not load that chapter.', 'error');
        return false;
      });
  }

  function enterEditChapter() {
    if (state.loadingEdit) return;
    openEditChapterFile(
      manageStorySelect ? manageStorySelect.value : '',
      manageChapterSelect ? manageChapterSelect.value : ''
    );
  }

  function openEditStorySlug(slug) {
    var fic = slug ? findFic(slug) : null;
    if (!fic) {
      setFormMsg('Pick a story first.', 'error');
      return Promise.resolve(false);
    }
    var path = 'content/fics/' + slug + '/fic.json';
    state.loadingEdit = true;
    setFormMsg('loading story details…', '');
    return getFile(path)
      .then(function (fileData) {
        state.loadingEdit = false;
        if (!fileData) throw new Error('Could not find that story info file.');
        var meta;
        try {
          meta = JSON.parse(fileData.text);
        } catch (error) {
          throw new Error('The story info file has a format problem.');
        }
        if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
          throw new Error('The story info file has a format problem.');
        }
        state.editing = {
          kind: 'story',
          path: path,
          sha: fileData.sha,
          ficSlug: slug,
          meta: meta,
          existingCover: meta.cover || '',
        };
        resetDeleteConfirm();
        setMode('story');
        if (storySelect) {
          storySelect.value = slug;
          storySelect.disabled = true;
        }
        if (storyTitleInput) storyTitleInput.value = meta.title || fic.title || '';
        if (storySummaryInput) storySummaryInput.value = meta.summary || '';
        if (storyStatusSelect) {
          var storyStatus = String(meta.status || 'ongoing').toLowerCase();
          if (['ongoing', 'complete', 'hiatus'].indexOf(storyStatus) === -1) storyStatus = 'ongoing';
          storyStatusSelect.value = storyStatus;
        }
        if (storyTagsInput) storyTagsInput.value = Array.isArray(meta.tags) ? meta.tags.join(', ') : '';
        if (storyWattpadInput) storyWattpadInput.value = meta.wattpad || '';
        if (storyCoverInput) storyCoverInput.value = '';
        clearCover();
        syncStoryFields();
        setFormMsg('', '');
        showEditingBanner('editing story details: ' + (meta.title || fic.title));
        restoreEditDraft(currentDraftKey());
        updatePreview();
        return true;
      })
      .catch(function (error) {
        state.loadingEdit = false;
        setFormMsg(error && error.message ? error.message : 'Could not load that story.', 'error');
        return false;
      });
  }

  function enterEditStory() {
    if (state.loadingEdit) return;
    openEditStorySlug(manageFicSelect ? manageFicSelect.value : '');
  }

  function openEditOcItem(item) {
    if (!item || !item.path) {
      setFormMsg('Pick a character first.', 'error');
      return Promise.resolve(false);
    }
    if (state.loadingEdit) return Promise.resolve(false);
    state.loadingEdit = true;
    setFormMsg('loading character…', '');
    return getFile(item.path)
      .then(function (fileData) {
        state.loadingEdit = false;
        if (!fileData) throw new Error('Could not find that character file.');
        var parsed = parseOc(fileData.text);
        var data = parsed.data || {};
        state.editing = {
          kind: 'oc',
          path: item.path,
          sha: fileData.sha,
          existingPortrait: data.portrait || '',
        };
        resetDeleteConfirm();
        setMode('oc');
        if (ocNameInput) ocNameInput.value = data.name || ocLabelFromFile(item.name);
        fillOcFields(data);
        var savedKind = String(data.kind || 'oc').trim();
        var savedKindLower = savedKind.toLowerCase();
        fillOcField(
          ocStorySelect,
          String(data.story || '').trim()
        );
        fillOcField(
          ocKindSelect,
          savedKindLower === 'oc' || savedKindLower === 'canon' ? savedKindLower : savedKind
        );
        var savedCreator = String(data.creator || 'zay').trim();
        fillOcField(
          ocCreatorSelect,
          savedCreator.toLowerCase() === 'zay' ? 'zay' : savedCreator === 'others' ? 'others' : savedCreator
        );
        if (ocColorInput) ocColorInput.value = data.color || '';
        if (ocShortInput) ocShortInput.value = data.short || '';
        if (ocTagsInput) ocTagsInput.value = Array.isArray(data.tags) ? data.tags.join(', ') : '';
        if (ocTextInput) ocTextInput.value = parsed.body || '';
        var savedOcArtist = typeof data.artist === 'string' ? data.artist.trim() : '';
        if (ocArtistSelect) {
          ocArtistSelect.value =
            savedOcArtist === 'Rue' || savedOcArtist === 'Crisis' ? savedOcArtist : savedOcArtist ? '__other' : '';
        }
        if (ocArtistOtherInput) {
          ocArtistOtherInput.value =
            savedOcArtist && savedOcArtist !== 'Rue' && savedOcArtist !== 'Crisis' && savedOcArtist !== 'Other'
              ? savedOcArtist
              : '';
        }
        syncOcArtistOther();
        if (ocPortraitInput) ocPortraitInput.value = '';
        clearPortrait();
        clearOcGallery();
        var savedGallery = Array.isArray(data.gallery) ? data.gallery : [];
        var savedCaptions = Array.isArray(data.gallery_captions) ? data.gallery_captions : [];
        savedGallery.forEach(function (token, galleryIndex) {
          if (typeof token !== 'string' || !token) return;
          if (token.indexOf('post:') === 0) {
            state.gallery.push({
              id: nextGalleryId(),
              kind: 'post',
              slug: token.slice(5),
              url: '',
              title: '',
              caption:
                typeof savedCaptions[galleryIndex] === 'string' ? savedCaptions[galleryIndex] : '',
            });
          } else if (token.charAt(0) === '/' || /^https?:\/\//.test(token)) {
            state.gallery.push({
              id: nextGalleryId(),
              kind: 'image',
              path: token,
              url: token,
              title: '',
              caption: typeof savedCaptions[galleryIndex] === 'string' ? savedCaptions[galleryIndex] : '',
            });
          }
        });
        resolveGalleryPostItems();
        if (state.galleryPosts) fillGalleryPostSelect();
        syncOcGallery();
        fillOcMovesFromData(data);
        setFormMsg('', '');
        showEditingBanner('editing character: ' + (data.name || ocLabelFromFile(item.name)));
        restoreEditDraft(currentDraftKey());
        updatePreview();
        return true;
      })
      .catch(function (error) {
        state.loadingEdit = false;
        setFormMsg(error && error.message ? error.message : 'Could not load that character.', 'error');
        return false;
      });
  }

  function enterEditOc() {
    if (state.loadingEdit) return;
    var item = selectedManageOc();
    if (!item) {
      setFormMsg('Pick a character first.', 'error');
      return;
    }
    openEditOcItem(item);
  }

  function setTeamChoice(select, other, value) {
    if (!select) return;
    var text = value == null ? '' : String(value).trim();
    if (!text) {
      select.value = '';
      if (other) other.value = '';
      return;
    }
    var matched = '';
    Array.prototype.some.call(select.options, function (opt) {
      if (opt.value && opt.value !== '__other' && (opt.value === text || opt.textContent.trim().toLowerCase() === text.toLowerCase())) {
        matched = opt.value;
        return true;
      }
      return false;
    });
    if (matched) {
      select.value = matched;
      if (other) other.value = '';
    } else {
      select.value = '__other';
      if (other) other.value = text;
    }
  }

  function setTeamRefSelect(select, other, ref) {
    if (!select) return;
    if (!ref || !ref.name) {
      select.value = '';
      if (other) other.value = '';
      return;
    }
    var want = ref.oc ? 'oc:' + ref.oc : '';
    var has = want && Array.prototype.some.call(select.options, function (opt) {
      return opt.value === want;
    });
    if (has) {
      select.value = want;
      if (other) other.value = '';
      return;
    }
    select.value = '__other';
    if (other) other.value = ref.name;
  }

  function teamStarCount(value) {
    var n = Math.round(Number(value) || 0);
    return Math.max(0, Math.min(5, n));
  }

  function openEditTeamItem(item) {
    if (!item || !item.path) {
      setFormMsg('Pick a team first.', 'error');
      return Promise.resolve(false);
    }
    if (state.loadingEdit) return Promise.resolve(false);
    state.loadingEdit = true;
    setFormMsg('loading team…', '');
    return getFile(item.path)
      .then(function (fileData) {
        state.loadingEdit = false;
        if (!fileData) throw new Error('Could not find that team file.');
        var data;
        try {
          data = JSON.parse(fileData.text);
        } catch (error) {
          throw new Error('That team file has a format problem.');
        }
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('That team file has a format problem.');
        }
        resetForm();
        state.editing = {
          kind: 'team',
          path: item.path,
          sha: fileData.sha,
          existingLogo: typeof data.logo === 'string' ? data.logo.trim() : '',
          raw: data,
        };
        resetDeleteConfirm();
        setMode('team');
        if (teamNameInput) teamNameInput.value = String(data.name || '').trim() || teamLabelFromFile(item.name);
        if (teamDetailsInput) {
          teamDetailsInput.value =
            typeof data.details === 'string' && trimText(data.details) ? data.details : TEAM_TEXT_TEMPLATE;
        }
        setTeamChoice(teamStorySelect, teamStoryOther, data.story || '');
        setTeamChoice(teamTacticsSelect, teamTacticsOther, typeof data.tactics === 'string' ? data.tactics : '');
        setTeamRefSelect(teamCoachSelect, teamCoachOther, data.coach);
        syncTeamOthers();
        [teamStorySelect, teamTacticsSelect, teamCoachSelect].forEach(function (el) {
          if (el && window.zayRefreshPicker) window.zayRefreshPicker(el);
        });
        if (state.editing.existingLogo) {
          state.team.logo = { existing: true, path: state.editing.existingLogo, url: state.editing.existingLogo };
        }
        syncTeamLogo();
        var members = Array.isArray(data.members) ? data.members : [];
        members.forEach(function (member) {
          if (!member || typeof member !== 'object') return;
          var oc = String(member.oc || '').trim();
          var memberName = String(member.name || '').trim();
          if (!memberName && oc) {
            var ocItem = teamOcs.filter(function (entry) {
              return entry.slug === oc;
            })[0];
            memberName = ocItem ? ocItem.name : oc;
          }
          if (!memberName) return;
          var memberImage = typeof member.image === 'string' ? member.image.trim() : '';
          state.team.seq += 1;
          state.team.members.push({
            id: 'm' + state.team.seq,
            name: memberName,
            oc: oc,
            position: String(member.position || '').trim(),
            element: String(member.element || '').trim(),
            gender: String(member.gender || '').trim(),
            year: String(member.year || '').trim(),
            number: member.number == null ? '' : String(member.number).trim(),
            image: memberImage ? { existing: true, path: memberImage, url: memberImage } : null,
          });
        });
        syncTeamMembers();
        if (teamCaptainSelect) {
          var captain = data.captain && typeof data.captain === 'object' ? data.captain : null;
          var capOc = captain ? String(captain.oc || '').trim() : '';
          var capName = captain ? String(captain.name || '').trim().toLowerCase() : '';
          var capMember = null;
          if (capOc) {
            capMember = state.team.members.filter(function (member) {
              return member.oc === capOc;
            })[0] || null;
          }
          if (!capMember && capName) {
            capMember = state.team.members.filter(function (member) {
              return String(member.name).toLowerCase() === capName;
            })[0] || null;
          }
          teamCaptainSelect.value = capMember ? capMember.id : '';
          if (window.zayRefreshPicker) window.zayRefreshPicker(teamCaptainSelect);
        }
        var formations = Array.isArray(data.formations) ? data.formations : [];
        formations.forEach(function (entry) {
          if (!entry) return;
          if (typeof entry === 'string') {
            var shapeOnly = entry.trim();
            if (!shapeOnly) return;
            state.team.seq += 1;
            state.team.formations.push({
              id: 'f' + state.team.seq,
              shape: shapeOnly,
              name: '',
              of: 0,
              df: 0,
              description: '',
              image: null,
            });
            return;
          }
          if (typeof entry !== 'object') return;
          var shape = String(entry.shape || '').trim();
          var formationName = String(entry.name || '').trim();
          if (!shape && !formationName) return;
          var formationImage = String(entry.image || entry.picture || '').trim();
          state.team.seq += 1;
          state.team.formations.push({
            id: 'f' + state.team.seq,
            shape: shape,
            name: formationName,
            of: teamStarCount(entry.of != null ? entry.of : entry.ofStars),
            df: teamStarCount(entry.df != null ? entry.df : entry.dfStars),
            description: String(entry.description || entry.game || '').trim(),
            image: formationImage ? { existing: true, path: formationImage, url: formationImage } : null,
          });
        });
        syncTeamFormations();
        var tacticItems = Array.isArray(data.tacticItems) ? data.tacticItems : [];
        tacticItems.forEach(function (entry) {
          if (!entry || typeof entry !== 'object') return;
          var tName = String(entry.name || '').trim();
          var tDesc = String(entry.description || '').trim();
          var tImage = String(entry.image || entry.picture || '').trim();
          if (!tName && !tDesc && !tImage) return;
          state.team.seq += 1;
          state.team.tacticItems.push({
            id: 't' + state.team.seq,
            name: tName,
            description: tDesc,
            image: tImage ? { existing: true, path: tImage, url: tImage } : null,
          });
        });
        syncTeamTactics();
        var kit = Array.isArray(data.kit) ? data.kit : [];
        kit
          .filter(function (path) {
            return typeof path === 'string' && path.trim();
          })
          .slice(0, 5)
          .forEach(function (path) {
            var kitPath = path.trim();
            state.team.seq += 1;
            state.team.kit.push({ id: 'k' + state.team.seq, path: kitPath, url: kitPath, existing: true });
          });
        syncTeamKit();
        setFormMsg('', '');
        showEditingBanner('editing team: ' + (String(data.name || '').trim() || teamLabelFromFile(item.name)));
        updatePreview();
        return true;
      })
      .catch(function (error) {
        state.loadingEdit = false;
        setFormMsg(error && error.message ? error.message : 'Could not load that team.', 'error');
        return false;
      });
  }

  function enterEditTeam() {
    if (state.loadingEdit) return;
    var item = selectedManageTeam();
    if (!item) {
      setFormMsg('Pick a team first.', 'error');
      return;
    }
    openEditTeamItem(item);
  }

  function cancelEdit() {
    if (!state.editing) return;
    clearCurrentDraft();
    state.editing = null;
    if (storySelect) storySelect.disabled = false;
    hideEditingBanner();
    resetForm();
    setFormMsg('', '');
    setMode('post');
  }

  function exitEdit(returnTo) {
    clearCurrentDraft();
    state.editing = null;
    if (storySelect) storySelect.disabled = false;
    hideEditingBanner();
    resetForm();
    if (returnTo === 'post' || returnTo === 'chapter' || returnTo === 'oc' || returnTo === 'misc' || returnTo === 'team' || returnTo === 'story') {
      state.manageKind = returnTo;
      setMode('manage');
      setManageKind(returnTo, true);
    } else {
      setMode('post');
    }
  }

  function handleDeletePost() {
    if (!deletePostBtn) return;
    var item = selectedManagePost();
    if (!item) {
      setFormMsg('Pick a post to delete first.', 'error');
      return;
    }
    var key = 'post:' + item.path;
    if (state.pendingDelete !== key) {
      resetDeleteConfirm();
      state.pendingDelete = key;
      deletePostBtn.textContent = 'confirm delete post';
      deletePostBtn.classList.add('is-armed');
      setFormMsg('Press "confirm delete post" again to remove this post. This cannot be undone from this page.', '');
      return;
    }
    state.pendingDelete = '';
    deletePostBtn.disabled = true;
    if (editPostBtn) editPostBtn.disabled = true;
    deletePostBtn.textContent = 'deleting…';
    api('/repos/' + REPO + '/contents/' + encodeURI(item.path), {
      method: 'DELETE',
      body: {
        message: 'Delete post: ' + item.name.replace(/\.json$/, ''),
        sha: item.sha,
        branch: BRANCH,
      },
    })
      .then(function (res) {
        if (!res.ok) throw new Error(apiError(res));
        resetDeleteConfirm();
        deletePostBtn.disabled = false;
        if (editPostBtn) editPostBtn.disabled = false;
        state.managePosts = null;
        loadManagePosts();
        setOkHtml(
          'post deleted! the feed updates in about a minute. <a class="text-link" href="/">open the feed</a>'
        );
      })
      .catch(function (error) {
        deletePostBtn.disabled = false;
        if (editPostBtn) editPostBtn.disabled = false;
        resetDeleteConfirm();
        setFormMsg(error && error.message ? error.message : 'Could not delete that post. Try again.', 'error');
      });
  }

  function handleDeleteChapter() {
    if (!deleteChapterBtn) return;
    var slug = manageStorySelect ? manageStorySelect.value : '';
    var file = manageChapterSelect ? manageChapterSelect.value : '';
    var fic = slug ? findFic(slug) : null;
    if (!fic) {
      setFormMsg('Pick a story first.', 'error');
      return;
    }
    if (!file) {
      setFormMsg('Pick a chapter to delete first.', 'error');
      return;
    }
    var key = 'chapter:' + slug + ':' + file;
    if (state.pendingDelete !== key) {
      resetDeleteConfirm();
      state.pendingDelete = key;
      deleteChapterBtn.textContent = 'confirm delete chapter';
      deleteChapterBtn.classList.add('is-armed');
      setFormMsg('Press "confirm delete chapter" again to remove this chapter. This cannot be undone from this page.', '');
      return;
    }
    state.pendingDelete = '';
    deleteChapterBtn.disabled = true;
    if (editChapterBtn) editChapterBtn.disabled = true;
    deleteChapterBtn.textContent = 'deleting…';
    var chapterRel = 'chapters/' + file;
    var chapterPath = 'content/fics/' + slug + '/' + chapterRel;
    getFile('content/fics/' + slug + '/fic.json')
      .then(function (current) {
        if (!current) return null;
        var meta;
        try {
          meta = JSON.parse(current.text);
        } catch (error) {
          throw new Error('The story info file has a format problem.');
        }
        if (!Array.isArray(meta.chapters)) return null;
        var before = meta.chapters.length;
        meta.chapters = meta.chapters.filter(function (entry) {
          var entryFile = typeof entry === 'string' ? entry : entry && entry.file;
          return entryFile !== chapterRel;
        });
        if (meta.chapters.length === before) return null;
        return putFile(
          'content/fics/' + slug + '/fic.json',
          JSON.stringify(meta, null, 2) + '\n',
          'Remove chapter from ' + fic.title,
          current.sha
        );
      })
      .then(function () {
        return getFile(chapterPath);
      })
      .then(function (chapterFile) {
        if (!chapterFile) throw new Error('Could not find that chapter file in the repo.');
        return api('/repos/' + REPO + '/contents/' + encodeURI(chapterPath), {
          method: 'DELETE',
          body: {
            message: 'Delete chapter: ' + file + ' from ' + fic.title,
            sha: chapterFile.sha,
            branch: BRANCH,
          },
        }).then(function (res) {
          if (!res.ok) throw new Error(apiError(res));
        });
      })
      .then(function () {
        resetDeleteConfirm();
        deleteChapterBtn.disabled = false;
        if (editChapterBtn) editChapterBtn.disabled = false;
        if (manageStorySelect) manageStorySelect.value = slug;
        state.manageChapters = null;
        loadManageChapters();
        setOkHtml(
          'chapter deleted! the story page updates in about a minute. <a class="text-link" href="/stories/' +
            esc(encodeURIComponent(slug)) +
            '/">open the story</a>'
        );
      })
      .catch(function (error) {
        deleteChapterBtn.disabled = false;
        if (editChapterBtn) editChapterBtn.disabled = false;
        resetDeleteConfirm();
        setFormMsg(error && error.message ? error.message : 'Could not delete that chapter. Try again.', 'error');
      });
  }

  function handleDeleteOc() {
    if (!deleteOcBtn) return;
    var item = selectedManageOc();
    if (!item) {
      setFormMsg('Pick a character to delete first.', 'error');
      return;
    }
    var key = 'oc:' + item.path;
    if (state.pendingDelete !== key) {
      resetDeleteConfirm();
      state.pendingDelete = key;
      deleteOcBtn.textContent = 'confirm delete character';
      deleteOcBtn.classList.add('is-armed');
      setFormMsg('Press "confirm delete character" again to remove this character. This cannot be undone from this page.', '');
      return;
    }
    state.pendingDelete = '';
    deleteOcBtn.disabled = true;
    if (editOcBtn) editOcBtn.disabled = true;
    deleteOcBtn.textContent = 'deleting…';
    api('/repos/' + REPO + '/contents/' + encodeURI(item.path), {
      method: 'DELETE',
      body: {
        message: 'Delete character: ' + item.name.replace(/\.md$/i, ''),
        sha: item.sha,
        branch: BRANCH,
      },
    })
      .then(function (res) {
        if (!res.ok) throw new Error(apiError(res));
        resetDeleteConfirm();
        deleteOcBtn.disabled = false;
        if (editOcBtn) editOcBtn.disabled = false;
        state.manageOcs = null;
        loadManageOcs();
        setOkHtml(
          'character deleted! the wiki updates in about a minute. <a class="text-link" href="/wiki/">open the wiki</a>'
        );
      })
      .catch(function (error) {
        deleteOcBtn.disabled = false;
        if (editOcBtn) editOcBtn.disabled = false;
        resetDeleteConfirm();
        setFormMsg(error && error.message ? error.message : 'Could not delete that character. Try again.', 'error');
      });
  }

  function handleDeleteTeam() {
    if (!deleteTeamBtn) return;
    var item = selectedManageTeam();
    if (!item) {
      setFormMsg('Pick a team to delete first.', 'error');
      return;
    }
    var key = 'team:' + item.path;
    if (state.pendingDelete !== key) {
      resetDeleteConfirm();
      state.pendingDelete = key;
      deleteTeamBtn.textContent = 'confirm delete team';
      deleteTeamBtn.classList.add('is-armed');
      setFormMsg('Press "confirm delete team" again to remove this team. This cannot be undone from this page.', '');
      return;
    }
    state.pendingDelete = '';
    deleteTeamBtn.disabled = true;
    if (editTeamBtn) editTeamBtn.disabled = true;
    deleteTeamBtn.textContent = 'deleting…';
    api('/repos/' + REPO + '/contents/' + encodeURI(item.path), {
      method: 'DELETE',
      body: {
        message: 'Delete team: ' + teamItemLabel(item),
        sha: item.sha,
        branch: BRANCH,
      },
    })
      .then(function (res) {
        if (!res.ok) throw new Error(apiError(res));
        resetDeleteConfirm();
        deleteTeamBtn.disabled = false;
        if (editTeamBtn) editTeamBtn.disabled = false;
        state.manageTeams = null;
        loadManageTeams();
        setOkHtml(
          'team deleted! the teams page updates in about a minute. <a class="text-link" href="/teams/">open the teams page</a>'
        );
      })
      .catch(function (error) {
        deleteTeamBtn.disabled = false;
        if (editTeamBtn) editTeamBtn.disabled = false;
        resetDeleteConfirm();
        setFormMsg(error && error.message ? error.message : 'Could not delete that team. Try again.', 'error');
      });
  }

  /* ---------- publish ---------- */

  function resetForm() {
    [
      titleInput,
      textInput,
      sourceInput,
      noteInput,
      altInput,
      captionInput,
      tagsInput,
      storyTitleInput,
      storySummaryInput,
      storyTagsInput,
      storyWattpadInput,
      chapterTitleInput,
      chapterTextInput,
      ocNameInput,
      ocColorInput,
      ocShortInput,
      ocTagsInput,
      ocTextInput,
    ].forEach(function (el) {
      if (el) el.value = '';
    });
    if (dateInput) dateInput.value = today();
    if (ficSelect) ficSelect.value = '';
    ocFieldInputs.forEach(function (el) {
      el.value = '';
      if (el.tagName === 'SELECT') {
        syncOcChoice(el);
        if (window.zayRefreshPicker) window.zayRefreshPicker(el);
      }
    });
    if (ocTextInput) ocTextInput.value = OC_TEXT_TEMPLATE;
    if (ocStorySelect) ocStorySelect.value = '';
    if (ocStoryOtherInput) ocStoryOtherInput.value = '';
    if (ocKindSelect) ocKindSelect.value = '';
    if (ocKindOtherInput) ocKindOtherInput.value = '';
    if (ocCreatorSelect) ocCreatorSelect.value = '';
    if (ocCreatorOtherInput) ocCreatorOtherInput.value = '';
    [ocStorySelect, ocKindSelect, ocCreatorSelect].forEach(function (el) {
      if (el && window.zayRefreshPicker) window.zayRefreshPicker(el);
    });
    if (ocPortraitInput) ocPortraitInput.value = '';
    clearOcMoves();
    if (artistSelect) artistSelect.value = '';
    if (artistOtherInput) artistOtherInput.value = '';
    if (ocArtistSelect) ocArtistSelect.value = '';
    if (ocArtistOtherInput) ocArtistOtherInput.value = '';
    if (ocArtistSelect && window.zayRefreshPicker) window.zayRefreshPicker(ocArtistSelect);
    if (ocGalleryPostSelect) ocGalleryPostSelect.value = '';
    if (imageInput) imageInput.value = '';
    state.imagesBusy = 0;
    if (fanartCheck) fanartCheck.checked = false;
    if (pinCheck) pinCheck.checked = false;
    if (storySelect) {
      storySelect.value = '__new';
      storySelect.disabled = false;
    }
    if (storyStatusSelect) storyStatusSelect.value = 'ongoing';
    if (storyCoverInput) storyCoverInput.value = '';
    clearImages();
    clearCover();
    clearPortrait();
    clearOcGallery();
    clearChapterPhotoPreviews();
    clearOcErrors();
    if (miscNameInput) miscNameInput.value = '';
    if (miscCategorySelect) miscCategorySelect.value = '';
    if (miscSourceSelect) miscSourceSelect.value = '';
    if (miscCategoryOther) miscCategoryOther.value = '';
    if (miscSourceOther) miscSourceOther.value = '';
    if (miscColorInput) miscColorInput.value = '';
    if (miscShortInput) miscShortInput.value = '';
    if (miscTagsInput) miscTagsInput.value = '';
    if (miscTextInput) miscTextInput.value = MISC_TEXT_TEMPLATE;
    clearMiscMedia();
    syncMiscOthers();
    if (teamNameInput) teamNameInput.value = '';
    if (teamFormationName) teamFormationName.value = '';
    if (teamFormationSelect) teamFormationSelect.value = '';
    [teamStorySelect, teamTacticsSelect, teamCoachSelect, teamMemberSelect, teamCaptainSelect].forEach(function (el) {
      if (el) el.value = '';
    });
    [teamStorySelect, teamTacticsSelect, teamCoachSelect, teamMemberSelect, teamCaptainSelect, teamFormationSelect].forEach(function (el) {
      if (el && window.zayRefreshPicker) window.zayRefreshPicker(el);
    });
    if (teamLogoInput) teamLogoInput.value = '';
    if (teamFormationImageInput) teamFormationImageInput.value = '';
    if (teamFormationDesc) teamFormationDesc.value = '';
    if (teamTacticName) teamTacticName.value = '';
    if (teamTacticDesc) teamTacticDesc.value = '';
    if (teamTacticImageInput) teamTacticImageInput.value = '';
    if (teamDetailsInput) teamDetailsInput.value = TEAM_TEXT_TEMPLATE;
    [teamFormationOf, teamFormationDf, teamMemberPosition, teamMemberElement].forEach(function (el) {
      if (el) el.value = '';
      if (el && window.zayRefreshPicker) window.zayRefreshPicker(el);
    });
    if (teamMemberPictureInput) teamMemberPictureInput.value = '';
    state.team.members = [];
    state.team.formations = [];
    state.team.tacticItems = [];
    clearTeamLogo();
    clearTeamFormationImage();
    clearTeamTacticImage();
    clearTeamMemberPicture();
    clearTeamKit();
    syncTeamOthers();
    syncTeamMembers();
    syncTeamLogo();
    syncTeamFormations();
    syncTeamFormationImage();
    syncTeamTactics();
    syncTeamTacticImage();
    syncTeamKit();
    syncArtistOther();
    syncOcArtistOther();
    syncOcRequiredOthers();
    syncStoryFields();
    if (state.mode === 'post' && state.type !== 'text') setType('text');
    updatePublishLabel();
    updatePreview();
  }

  function startBusy() {
    state.publishing = true;
    if (publishBtn) {
      publishBtn.disabled = true;
      publishBtn.textContent = 'publishing…';
    }
    setFormMsg('', '');
  }

  function stopBusy() {
    state.publishing = false;
    if (publishBtn) publishBtn.disabled = false;
    updatePublishLabel();
  }

  function finishStory(slug, label) {
    stopBusy();
    clearCurrentDraft();
    resetForm();
    if (formMsg) {
      formMsg.className = 'compose-msg is-ok';
      formMsg.innerHTML =
        esc(label) +
        ' the story page updates in about a minute. <a class="text-link" href="/stories/' +
        esc(encodeURIComponent(slug)) +
        '/">open the story</a>';
    }
  }

  function publish(event) {
    if (event) event.preventDefault();
    if (state.publishing) return;
    if (state.mode === 'manage') return;
    if (
      state.imagesBusy > 0 ||
      state.coverBusy ||
      state.portraitBusy ||
      state.chapterPhotoBusy ||
      state.galleryBusy > 0 ||
      state.ocMovesBusy > 0 ||
      state.misc.imageBusy ||
      state.misc.galleryBusy > 0 ||
      state.team.kitBusy > 0 ||
      state.team.logoBusy > 0 ||
      state.team.pendingImages > 0
    ) {
      setFormMsg('Wait for the image to finish preparing, then publish.', 'error');
      return;
    }
    if (state.mode === 'story') {
      publishStory();
    } else if (state.mode === 'oc') {
      publishOc();
    } else if (state.mode === 'misc') {
      publishMisc();
    } else if (state.mode === 'team') {
      publishTeam();
    } else {
      publishPost();
    }
  }

  function uploadImageFile(blob, imagePath, message) {
    return blobToBase64(blob).then(function (content) {
      return api('/repos/' + REPO + '/contents/' + encodeURI(imagePath), {
        method: 'PUT',
        body: { message: message, content: content, branch: BRANCH },
      }).then(function (res) {
        if (!res.ok) throw new Error(apiError(res));
      });
    });
  }

  function uploadImages(base, messagePrefix) {
    var paths = [];
    var count = state.images.length;
    var sequence = Promise.resolve();
    state.images.forEach(function (item, index) {
      sequence = sequence.then(function () {
        var attempt = 1;
        function chooseName() {
          var candidate =
            (count === 1 ? base : base + '-' + (index + 1)) +
            (attempt === 1 ? '' : '-' + attempt) +
            '.' +
            item.ext;
          return fileExists('assets/images/' + candidate).then(function (found) {
            if (found) {
              attempt++;
              return chooseName();
            }
            var imagePath = 'assets/images/' + candidate;
            return uploadImageFile(item.blob, imagePath, messagePrefix + ' ' + base).then(function () {
              paths.push('/' + imagePath);
            });
          });
        }
        return chooseName();
      });
    });
    return sequence.then(function () {
      return paths;
    });
  }

  function setPostImages(post, paths) {
    if (paths.length > 1) {
      post.images = paths;
    } else if (paths.length === 1) {
      post.image = paths[0];
    }
  }

  function unpinOtherPosts(keepPath) {
    return api('/repos/' + REPO + '/contents/content/posts?ref=' + encodeURIComponent(BRANCH)).then(function (res) {
      if (res.status === 404) return;
      if (!res.ok) throw new Error(apiError(res));
      var files = (res.data || []).filter(function (entry) {
        return entry && entry.type === 'file' && /\.json$/i.test(entry.name);
      });
      var chain = Promise.resolve();
      files.forEach(function (entry) {
        chain = chain.then(function () {
          if (entry.path === keepPath) return;
          return api(
            '/repos/' + REPO + '/contents/' + encodeURI(entry.path) + '?ref=' + encodeURIComponent(BRANCH)
          ).then(function (fileRes) {
            if (!fileRes.ok) return;
            var text = b64ToUtf8(
              fileRes.data && typeof fileRes.data.content === 'string' ? fileRes.data.content : ''
            );
            var data = null;
            try {
              data = JSON.parse(text);
            } catch (error) {
              data = null;
            }
            if (!data || data.pinned !== true) return;
            delete data.pinned;
            return api('/repos/' + REPO + '/contents/' + encodeURI(entry.path), {
              method: 'PUT',
              body: {
                message: 'Unpin post: ' + entry.name.replace(/\.json$/, ''),
                content: utf8ToBase64(JSON.stringify(data, null, 2) + '\n'),
                branch: BRANCH,
                sha: fileRes.data.sha,
              },
            }).then(function (putRes) {
              if (!putRes.ok) throw new Error(apiError(putRes));
            });
          });
        });
      });
      return chain;
    });
  }

  function publishPost() {
    var type = state.type;
    var date = dateInput ? dateInput.value : '';
    var title = titleInput ? titleInput.value.trim() : '';
    var text = textInput ? textInput.value.trim() : '';
    var note = noteInput ? noteInput.value.trim() : '';
    var source = sourceInput ? sourceInput.value.trim() : '';
    var caption = captionInput ? captionInput.value.trim() : '';
    var alt = altInput ? altInput.value.trim() : '';
    var ficSlug = ficSelect ? ficSelect.value : '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormMsg('Pick a date for this post.', 'error');
      return;
    }
    if ((type === 'text' || type === 'quote') && !text) {
      setFormMsg(type === 'quote' ? 'Write the quote first.' : 'Write something in the post text.', 'error');
      return;
    }
    var editingPost = state.editing && state.editing.kind === 'post' ? state.editing : null;
    if (
      type === 'image' &&
      !state.images.length &&
      !(editingPost && editingPost.existingImages && editingPost.existingImages.length)
    ) {
      setFormMsg('Choose at least one image for this post.', 'error');
      return;
    }
    if (type === 'fic' && !ficSlug) {
      setFormMsg('Pick a story for this update.', 'error');
      return;
    }

    var tags = readTags();
    var post = { type: type, date: date, author: 'you' };

    if (type === 'text') {
      if (title) post.title = title;
      post.text = text;
    } else if (type === 'quote') {
      post.text = text;
      if (source) post.source = source;
    } else if (type === 'image') {
      if (title) post.title = title;
      if (alt) post.alt = alt;
      if (caption) post.caption = caption;
      var artistName = readArtist();
      if (artistName) post.artist = artistName;
    } else if (type === 'fic') {
      post.fic = ficSlug;
      if (note) post.note = note;
    }
    post.tags = tags;
    if (pinCheck && pinCheck.checked) post.pinned = true;

    if (editingPost) {
      startBusy();
      var saveEditedPost = function () {
        if (type !== 'image') return Promise.resolve();
        if (!state.images.length) {
          var kept = editingPost.existingImages || [];
          if (kept.length > 1) post.images = kept.slice();
          else if (kept.length === 1) post.image = kept[0];
          return Promise.resolve();
        }
        var baseName = String(editingPost.path.split('/').pop() || 'post').replace(/\.json$/, '');
        return uploadImages(baseName, 'Add image for post').then(function (paths) {
          setPostImages(post, paths);
        });
      };

      saveEditedPost()
        .then(function () {
          if (post.pinned) return unpinOtherPosts(editingPost.path);
        })
        .then(function () {
          return api('/repos/' + REPO + '/contents/' + encodeURI(editingPost.path), {
            method: 'PUT',
            body: {
              message:
                'Update post: ' + (title || text.slice(0, 60) || editingPost.path.split('/').pop()),
              content: utf8ToBase64(JSON.stringify(post, null, 2) + '\n'),
              branch: BRANCH,
              sha: editingPost.sha,
            },
          }).then(function (res) {
            if (!res.ok) throw new Error(apiError(res));
          });
        })
        .then(function () {
          stopBusy();
          state.managePosts = null;
          exitEdit('post');
          setOkHtml(
            'changes saved! the feed updates in about a minute. <a class="text-link" href="/">open the feed</a>'
          );
        })
        .catch(function (error) {
          stopBusy();
          setFormMsg(
            error && error.message ? error.message : 'Something went wrong. Try again.',
            'error'
          );
        });
      return;
    }

    var fic = type === 'fic' ? findFic(ficSlug) : null;
    var seed = title || (type === 'quote' ? text : '') || (fic ? fic.title : '') || type;
    var base = date + '-' + (slugify(seed) || type);

    startBusy();

    var chosenBase = '';
    var attempt = 1;

    function chooseBase() {
      var candidate = attempt === 1 ? base : base + '-' + attempt;
      return fileExists('content/posts/' + candidate + '.json').then(function (found) {
        if (found) {
          attempt++;
          return chooseBase();
        }
        chosenBase = candidate;
      });
    }

    chooseBase()
      .then(function () {
        if (type !== 'image') return null;
        return uploadImages(chosenBase, 'Add image for post').then(function (paths) {
          setPostImages(post, paths);
        });
      })
      .then(function () {
        if (!post.pinned) return null;
        return unpinOtherPosts('content/posts/' + chosenBase + '.json');
      })
      .then(function () {
        var postPath = 'content/posts/' + chosenBase + '.json';
        return api('/repos/' + REPO + '/contents/' + encodeURI(postPath), {
          method: 'PUT',
          body: {
            message: 'Add post: ' + (title || text.slice(0, 60) || chosenBase),
            content: utf8ToBase64(JSON.stringify(post, null, 2) + '\n'),
            branch: BRANCH,
          },
        }).then(function (res) {
          if (!res.ok) throw new Error(apiError(res));
        });
      })
      .then(function () {
        stopBusy();
        clearCurrentDraft();
        resetForm();
        if (formMsg) {
          formMsg.className = 'compose-msg is-ok';
          formMsg.innerHTML =
            'posted! the feed updates in about a minute. <a class="text-link" href="/">open the feed</a>';
        }
      })
      .catch(function (error) {
        stopBusy();
        setFormMsg(
          error && error.message ? error.message : 'Something went wrong. Try again.',
          'error'
        );
      });
  }

  function publishStoryDetails() {
    var editingStory = state.editing;
    var storyTitle = storyTitleInput ? storyTitleInput.value.trim() : '';
    if (!storyTitle) {
      setFormMsg('Give the story a title.', 'error');
      return;
    }
    var summary = storySummaryInput ? storySummaryInput.value.trim() : '';
    var status = storyStatusSelect ? storyStatusSelect.value : 'ongoing';
    if (['ongoing', 'complete', 'hiatus'].indexOf(status) === -1) status = 'ongoing';
    var tags = readStoryTags();
    var wattpad = storyWattpadInput ? storyWattpadInput.value.trim() : '';
    if (wattpad && !/^https?:\/\//.test(wattpad)) {
      setFormMsg('The Wattpad link should start with https://', 'error');
      return;
    }

    startBusy();
    uploadStoryCover(editingStory.ficSlug, 'Update cover for story ')
      .then(function (newCover) {
        var meta = {};
        var original = editingStory.meta || {};
        Object.keys(original).forEach(function (key) {
          meta[key] = original[key];
        });
        meta.title = storyTitle;
        meta.summary = summary;
        meta.status = status;
        meta.tags = tags;
        if (wattpad) meta.wattpad = wattpad;
        else delete meta.wattpad;
        if (newCover) meta.cover = newCover;
        else if (editingStory.existingCover) meta.cover = editingStory.existingCover;
        else delete meta.cover;
        return putFile(
          editingStory.path,
          JSON.stringify(meta, null, 2) + '\n',
          'Update story details: ' + storyTitle,
          editingStory.sha
        ).then(function () {
          return meta;
        });
      })
      .then(function (savedMeta) {
        var localFic = findFic(editingStory.ficSlug);
        if (localFic) {
          localFic.title = storyTitle;
          localFic.status = status;
          localFic.cover = savedMeta.cover || '';
          localFic.summary = summary;
        }
        stopBusy();
        exitEdit('story');
        setOkHtml(
          'story details saved! the story updates in about a minute. <a class="text-link" href="/stories/' +
            esc(encodeURIComponent(editingStory.ficSlug)) +
            '/">open the story</a>'
        );
      })
      .catch(function (error) {
        stopBusy();
        setFormMsg(
          error && error.message ? error.message : 'Something went wrong. Try again.',
          'error'
        );
      });
  }

  function uploadStoryCover(folder, label) {
    if (!state.cover) return Promise.resolve('');
    var coverBase = 'cover-' + folder;
    var coverAttempt = 1;

    function chooseCover() {
      var name =
        (coverAttempt === 1 ? coverBase : coverBase + '-' + coverAttempt) + '.' + state.cover.ext;
      return fileExists('assets/images/' + name).then(function (found) {
        if (found) {
          coverAttempt++;
          return chooseCover();
        }
        return name;
      });
    }

    return chooseCover().then(function (name) {
      var imagePath = 'assets/images/' + name;
      return blobToBase64(state.cover.blob).then(function (content) {
        return api('/repos/' + REPO + '/contents/' + encodeURI(imagePath), {
          method: 'PUT',
          body: {
            message: label + folder,
            content: content,
            branch: BRANCH,
          },
        }).then(function (res) {
          if (!res.ok) throw new Error(apiError(res));
          return '/' + imagePath;
        });
      });
    });
  }

  function publishStory() {
    if (state.editing && state.editing.kind === 'story') {
      publishStoryDetails();
      return;
    }
    var isNew = isNewStory();
    var chapterTitle = chapterTitleInput ? chapterTitleInput.value.trim() : '';
    var chapterText = chapterTextInput ? chapterTextInput.value.replace(/\r\n/g, '\n').trim() : '';
    if (!chapterTitle) {
      setFormMsg('Give the chapter a title.', 'error');
      return;
    }
    if (!chapterText) {
      setFormMsg('Write or paste the chapter text.', 'error');
      return;
    }
    var chSlugBase = slugify(chapterTitle) || 'chapter';

    if (state.editing && state.editing.kind === 'chapter') {
      var editingChapter = state.editing;
      var editFic = findFic(editingChapter.ficSlug);
      startBusy();
      putFile(
        editingChapter.path,
        chapterMarkdown(chapterTitle, chapterText),
        'Update chapter: ' + chapterTitle + (editFic ? ' in ' + editFic.title : ''),
        editingChapter.sha
      )
        .then(function () {
          stopBusy();
          exitEdit('chapter');
          setOkHtml(
            'changes saved! the story page updates in about a minute. <a class="text-link" href="/stories/' +
              esc(encodeURIComponent(editingChapter.ficSlug)) +
              '/">open the story</a>'
          );
        })
        .catch(function (error) {
          stopBusy();
          setFormMsg(
            error && error.message ? error.message : 'Something went wrong. Try again.',
            'error'
          );
        });
      return;
    }

    if (isNew) {
      var storyTitle = storyTitleInput ? storyTitleInput.value.trim() : '';
      if (!storyTitle) {
        setFormMsg('Give the story a title.', 'error');
        return;
      }
      var summary = storySummaryInput ? storySummaryInput.value.trim() : '';
      var status = storyStatusSelect ? storyStatusSelect.value : 'ongoing';
      if (['ongoing', 'complete', 'hiatus'].indexOf(status) === -1) status = 'ongoing';
      var tags = readStoryTags();
      var wattpad = storyWattpadInput ? storyWattpadInput.value.trim() : '';
      if (wattpad && !/^https?:\/\//.test(wattpad)) {
        setFormMsg('The Wattpad link should start with https://', 'error');
        return;
      }

      startBusy();
      var base = slugify(storyTitle) || 'story';
      var folder = '';
      var coverPath = '';
      var attempt = 1;

      function chooseFolder() {
        var candidate = attempt === 1 ? base : base + '-' + attempt;
        return fileExists('content/fics/' + candidate + '/fic.json').then(function (found) {
          if (found) {
            attempt++;
            return chooseFolder();
          }
          folder = candidate;
        });
      }

      chooseFolder()
        .then(function () {
          if (!state.cover) return null;
          var coverBase = 'cover-' + folder;
          var coverAttempt = 1;

          function chooseCover() {
            var name =
              (coverAttempt === 1 ? coverBase : coverBase + '-' + coverAttempt) +
              '.' +
              state.cover.ext;
            return fileExists('assets/images/' + name).then(function (found) {
              if (found) {
                coverAttempt++;
                return chooseCover();
              }
              return name;
            });
          }

          return chooseCover().then(function (name) {
            var imagePath = 'assets/images/' + name;
            return blobToBase64(state.cover.blob).then(function (content) {
              return api('/repos/' + REPO + '/contents/' + encodeURI(imagePath), {
                method: 'PUT',
                body: {
                  message: 'Add cover for story ' + folder,
                  content: content,
                  branch: BRANCH,
                },
              }).then(function (res) {
                if (!res.ok) throw new Error(apiError(res));
                coverPath = '/' + imagePath;
              });
            });
          });
        })
        .then(function () {
          var chapterFile = 'chapters/01-' + chSlugBase + '.md';
          return putFile(
            'content/fics/' + folder + '/' + chapterFile,
            chapterMarkdown(chapterTitle, chapterText),
            'Add chapter 1: ' + chapterTitle + ' to ' + storyTitle
          );
        })
        .then(function () {
          var meta = {
            title: storyTitle,
            summary: summary,
            status: status,
            tags: tags,
          };
          if (coverPath) meta.cover = coverPath;
          if (wattpad) meta.wattpad = wattpad;
          return putFile(
            'content/fics/' + folder + '/fic.json',
            JSON.stringify(meta, null, 2) + '\n',
            'Create story: ' + storyTitle
          );
        })
        .then(function () {
          finishStory(folder, 'story created!');
        })
        .catch(function (error) {
          stopBusy();
          setFormMsg(
            error && error.message ? error.message : 'Something went wrong. Try again.',
            'error'
          );
        });
      return;
    }

    var fic = findFic(storySelect ? storySelect.value : '');
    if (!fic) {
      setFormMsg('Pick a story for this chapter.', 'error');
      return;
    }

    startBusy();
    var n = (fic.chapters || 0) + 1;
    var chosenFile = '';

    function chooseChapter() {
      var pad = String(n).length < 2 ? '0' + n : String(n);
      var file = 'chapters/' + pad + '-' + chSlugBase + '.md';
      return fileExists('content/fics/' + fic.slug + '/' + file).then(function (found) {
        if (found) {
          n++;
          return chooseChapter();
        }
        chosenFile = file;
      });
    }

    chooseChapter()
      .then(function () {
        return putFile(
          'content/fics/' + fic.slug + '/' + chosenFile,
          chapterMarkdown(chapterTitle, chapterText),
          'Add chapter ' + n + ': ' + chapterTitle + ' to ' + fic.title
        );
      })
      .then(function () {
        return getFile('content/fics/' + fic.slug + '/fic.json');
      })
      .then(function (current) {
        if (!current) throw new Error('Could not read the story info file for ' + fic.title + '.');
        var meta;
        try {
          meta = JSON.parse(current.text);
        } catch (error) {
          throw new Error('The story info file has a format problem, so the chapter was not added to its list.');
        }
        if (!Array.isArray(meta.chapters)) return null;
        meta.chapters.push({ file: chosenFile });
        return putFile(
          'content/fics/' + fic.slug + '/fic.json',
          JSON.stringify(meta, null, 2) + '\n',
          'Add chapter ' + n + ' to ' + fic.title,
          current.sha
        );
      })
      .then(function () {
        finishStory(fic.slug, 'chapter posted!');
      })
      .catch(function (error) {
        stopBusy();
        setFormMsg(
          error && error.message ? error.message : 'Something went wrong. Try again.',
          'error'
        );
      });
  }

  function ocSeedName() {
    var name = ocNameInput ? ocNameInput.value.trim() : '';
    return slugify(name) || 'character';
  }

  function uploadPortrait(label) {
    if (!state.portrait) return Promise.resolve('');
    var seed = ocSeedName();
    var attempt = 1;

    function chooseName() {
      var name = (attempt === 1 ? seed : seed + '-' + attempt) + '.' + state.portrait.ext;
      return fileExists('assets/images/' + name).then(function (found) {
        if (found) {
          attempt++;
          return chooseName();
        }
        return name;
      });
    }

    return chooseName().then(function (name) {
      var path = 'assets/images/' + name;
      return blobToBase64(state.portrait.blob).then(function (content) {
        return api('/repos/' + REPO + '/contents/' + encodeURI(path), {
          method: 'PUT',
          body: {
            message: 'Add portrait for ' + label,
            content: content,
            branch: BRANCH,
          },
        }).then(function (res) {
          if (!res.ok) throw new Error(apiError(res));
          return '/' + path;
        });
      });
    });
  }

  function uploadOcMoves(label) {
    var seed = ocSeedName();
    var counters = { hissatsu: 0, gimmicks: 0 };
    var chain = Promise.resolve();
    ['hissatsu', 'gimmicks'].forEach(function (kind) {
      ocMoveList(kind).forEach(function (item) {
        if (!item.blob) return;
        chain = chain.then(function () {
          if (!item.blob) return null;
          var labelPart = kind === 'hissatsu' ? 'hissatsu' : 'gimmick';
          function chooseName() {
            counters[kind] += 1;
            var candidate = seed + '-' + labelPart + '-' + counters[kind] + '.' + item.ext;
            return fileExists('assets/images/' + candidate).then(function (found) {
              if (found) return chooseName();
              var path = 'assets/images/' + candidate;
              return uploadImageFile(item.blob, path, 'Add ' + labelPart + ' photo for ' + label).then(
                function () {
                  item.image = '/' + path;
                  item.blob = null;
                }
              );
            });
          }
          return chooseName();
        });
      });
    });
    return chain.then(function () {
      ['hissatsu', 'gimmicks'].forEach(function (kind) {
        ocMoveList(kind).forEach(function (item) {
          if (!item.image && item.url && item.url.indexOf('/') === 0) item.image = item.url;
        });
      });
    });
  }

  function uploadOcGallery(label) {
    if (!state.gallery || !state.gallery.length) return Promise.resolve([]);
    var seed = ocSeedName() + '-gallery';
    var counter = 0;
    var entries = [];
    var chain = Promise.resolve();
    state.gallery.forEach(function (item) {
      chain = chain.then(function () {
        var caption = String(item.caption || '').trim();
        if (item.kind === 'post') {
          if (item.slug) entries.push({ token: 'post:' + item.slug, caption: caption });
          return null;
        }
        if (item.kind === 'image') {
          if (item.path) entries.push({ token: item.path, caption: caption });
          return null;
        }
        if (item.kind !== 'new' || !item.blob) return null;
        function chooseName() {
          counter++;
          var candidate = seed + '-' + counter + '.' + item.ext;
          return fileExists('assets/images/' + candidate).then(function (found) {
            if (found) return chooseName();
            var path = 'assets/images/' + candidate;
            return uploadImageFile(item.blob, path, 'Add gallery image for ' + label).then(function () {
              entries.push({ token: '/' + path, caption: caption });
            });
          });
        }
        return chooseName();
      });
    });
    return chain.then(function () {
      return entries.slice(0, 10);
    });
  }

  function publishOc() {
    clearOcErrors();
    var firstInvalid = null;
    var missing = [];
    function flag(key, message, label) {
      setOcError(key, message);
      if (!firstInvalid && ocErrorFields[key]) firstInvalid = ocErrorFields[key];
      if (label) missing.push(label);
    }
    var name = ocNameInput ? ocNameInput.value.trim() : '';
    if (!name) flag('name', 'Enter the character name.', 'character name');
    var kind = readOcKind();
    if (!kind) flag('kind', 'Pick whether this character is an OC or canon.', 'character type');
    var creator = readOcCreator();
    if (!creator) flag('creator', 'Pick who made this character: By Zay, By Rue, By RueZay, or Other.', 'created by');
    var ocStory = readOcStory();
    if (!ocStory) flag('story', 'Pick which story this character appears in.', 'story');
    var color = ocColorInput ? ocColorInput.value.trim() : '';
    var colorBad = !!(color && !/^#[0-9a-fA-F]{3,8}$/.test(color));
    if (colorBad) flag('color', 'The card colour should look like #189E7E, or leave it blank.', '');
    if (missing.length) {
      if (firstInvalid) firstInvalid.focus();
      setFormMsg('Fill in the required character fields before publishing: ' + missing.join(', ') + '.', 'error');
      return;
    }
    if (colorBad) {
      if (firstInvalid) firstInvalid.focus();
      setFormMsg('The card colour should look like #189E7E, or leave it blank.', 'error');
      return;
    }
    var savedMoves = collectOcMovesForSave();
    if (savedMoves.error) {
      setFormMsg(savedMoves.error, 'error');
      return;
    }
    var fields = {
      name: name,
      kind: kind,
      creator: creator,
      profile: readOcFields(),
      story: ocStory,
      color: color,
      short: ocShortInput ? ocShortInput.value.trim() : '',
      artist: readOcArtist(),
      tags: readOcTags(),
      body: ocTextInput ? ocTextInput.value : '',
      portrait: '',
      gallery: [],
      captions: [],
      hissatsu: savedMoves.hissatsu,
      gimmicks: savedMoves.gimmicks,
    };
    var editingOc = state.editing && state.editing.kind === 'oc' ? state.editing : null;

    if (editingOc) {
      var editedName = editingOc.path.split('/').pop().replace(/\.md$/i, '');
      startBusy();
      uploadPortrait(name)
        .then(function (portraitPath) {
          fields.portrait = state.portrait ? portraitPath : editingOc.existingPortrait || '';
          return uploadOcMoves(name);
        })
        .then(function () {
          fields.hissatsu = ocMovesSnapshot('hissatsu');
          fields.gimmicks = ocMovesSnapshot('gimmicks');
          return uploadOcGallery(name);
        })
        .then(function (galleryItems) {
          fields.gallery = galleryItems.map(function (entry) {
            return entry.token;
          });
          fields.captions = galleryItems.map(function (entry) {
            return entry.caption;
          });
          return putFile(
            editingOc.path,
            ocMarkdown(fields),
            'Update character: ' + name,
            editingOc.sha
          );
        })
        .then(function () {
          stopBusy();
          state.manageOcs = null;
          exitEdit('oc');
          setOkHtml(
            'changes saved! the wiki updates in about a minute. <a class="text-link" href="/wiki/' +
              esc(encodeURIComponent(editedName)) +
              '/">open the character page</a>'
          );
        })
        .catch(function (error) {
          stopBusy();
          setFormMsg(
            error && error.message ? error.message : 'Something went wrong. Try again.',
            'error'
          );
        });
      return;
    }

    startBusy();
    var base = slugify(name) || 'character';
    var chosen = '';
    var attempt = 1;

    function chooseFile() {
      var candidate = attempt === 1 ? base : base + '-' + attempt;
      return fileExists('content/ocs/' + candidate + '.md').then(function (found) {
        if (found) {
          attempt++;
          return chooseFile();
        }
        chosen = candidate;
      });
    }

    chooseFile()
      .then(function () {
        return uploadPortrait(name);
      })
      .then(function (portraitPath) {
        if (portraitPath) fields.portrait = portraitPath;
        return uploadOcMoves(name);
      })
      .then(function () {
        fields.hissatsu = ocMovesSnapshot('hissatsu');
        fields.gimmicks = ocMovesSnapshot('gimmicks');
        return uploadOcGallery(name);
      })
      .then(function (galleryItems) {
        fields.gallery = galleryItems.map(function (entry) {
          return entry.token;
        });
        fields.captions = galleryItems.map(function (entry) {
          return entry.caption;
        });
        return putFile(
          'content/ocs/' + chosen + '.md',
          ocMarkdown(fields),
          'Add character: ' + name
        );
      })
      .then(function () {
        stopBusy();
        clearCurrentDraft();
        resetForm();
        if (formMsg) {
          formMsg.className = 'compose-msg is-ok';
          formMsg.innerHTML =
            'character added! the wiki updates in about a minute. <a class="text-link" href="/wiki/' +
            esc(encodeURIComponent(chosen)) +
            '/">open the character page</a>';
        }
      })
      .catch(function (error) {
        stopBusy();
        setFormMsg(
          error && error.message ? error.message : 'Something went wrong. Try again.',
          'error'
        );
      });
  }

  /* ---------- misc wiki pages ---------- */

  function miscLabelFromFile(name) {
    return String(name || '')
      .replace(/\.md$/i, '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
  }

  function syncMiscOthers() {
    syncOtherInput(miscCategorySelect, miscCategoryOther);
    syncOtherInput(miscSourceSelect, miscSourceOther);
  }

  function clearMiscMedia() {
    state.misc.image = null;
    state.misc.imageUrl = '';
    state.misc.imageBusy = false;
    (state.misc.gallery || []).forEach(function (item) {
      if (item.kind === 'new' && item.url) URL.revokeObjectURL(item.url);
    });
    state.misc.gallery = [];
    state.misc.galleryBusy = 0;
    if (miscImageInput) miscImageInput.value = '';
    if (miscGalleryInput) miscGalleryInput.value = '';
  }

  function readMiscChoice(select, other) {
    var value = select ? select.value : '';
    if (!value) return '';
    if (value === '__other') {
      var text = other ? String(other.value || '').replace(/\s+/g, ' ').trim() : '';
      return capitalizeOcOther(text) || 'Others';
    }
    return value;
  }

  function readMiscTags() {
    var raw = miscTagsInput ? miscTagsInput.value : '';
    var seen = [];
    raw
      .split(',')
      .map(function (tag) {
        return tag.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, ' ');
      })
      .forEach(function (tag) {
        if (tag && seen.indexOf(tag) === -1) seen.push(tag);
      });
    return seen;
  }

  function updateMiscPreview() {
    if (!preview) return;
    var name = miscNameInput ? miscNameInput.value.trim() : '';
    var category = readMiscChoice(miscCategorySelect, miscCategoryOther);
    var source = readMiscChoice(miscSourceSelect, miscSourceOther);
    var shortText = miscShortInput ? miscShortInput.value.trim() : '';
    var text = miscTextInput ? miscTextInput.value : '';
    var tags = readMiscTags();
    preview.innerHTML =
      '<article class="post post--chapter">' +
      '<header class="post-head"><span class="post-kind">misc page</span><time class="post-date">' +
      esc(category || 'wiki') +
      '</time></header>' +
      (state.misc.imageUrl
        ? '<figure class="post-art"><img src="' +
          esc(state.misc.imageUrl) +
          '" alt="' +
          esc(name || 'misc page') +
          '"></figure>'
        : '') +
      (name ? '<h2 class="post-title">' + esc(name) + '</h2>' : '') +
      (shortText ? '<p class="post-caption">' + esc(shortText) + '</p>' : '') +
      (source ? '<p class="post-artist">source: <span>' + esc(source) + '</span></p>' : '') +
      '<div class="prose prose--post">' +
      mdBlock(stripEmptyOcSections(text)) +
      '</div>' +
      (tags.length
        ? '<footer class="post-foot"><div class="tags">' +
          tags
            .map(function (tag) {
              return '<span class="tag tag-static">#' + esc(tag) + '</span>';
            })
            .join('') +
          '</div></footer>'
        : '') +
      '</article>';
  }

  function selectedManageMisc() {
    var items = state.manageMisc || [];
    var value = manageMiscSelect ? manageMiscSelect.value : '';
    for (var i = 0; i < items.length; i++) {
      if (items[i].name === value) return items[i];
    }
    return null;
  }

  function fillManageMisc() {
    if (!manageMiscSelect) return;
    var items = state.manageMisc || [];
    if (!items.length) {
      manageMiscSelect.innerHTML = '<option value="">no misc pages yet</option>';
      return;
    }
    var current = manageMiscSelect.value;
    manageMiscSelect.innerHTML = items
      .map(function (item) {
        return '<option value="' + esc(item.name) + '">' + esc(miscLabelFromFile(item.name)) + '</option>';
      })
      .join('');
    if (
      current &&
      items.some(function (item) {
        return item.name === current;
      })
    ) {
      manageMiscSelect.value = current;
    }
  }

  function loadManageMisc() {
    if (!manageMiscSelect) return;
    if (state.manageMisc && state.manageMisc.length) {
      fillManageMisc();
      updatePreview();
      return;
    }
    manageMiscSelect.innerHTML = '<option value="">loading misc pages…</option>';
    api('/repos/' + REPO + '/contents/content/misc?ref=' + encodeURIComponent(BRANCH))
      .then(function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(apiError(res));
        return (res.data || [])
          .filter(function (entry) {
            return entry && entry.type === 'file' && /\.md$/i.test(entry.name);
          })
          .sort(function (a, b) {
            return a.name.localeCompare(b.name);
          });
      })
      .then(function (files) {
        state.manageMisc = files.map(function (entry) {
          return { name: entry.name, path: entry.path, sha: entry.sha };
        });
        fillManageMisc();
        updatePreview();
      })
      .catch(function (error) {
        state.manageMisc = null;
        manageMiscSelect.innerHTML = '<option value="">could not load misc pages</option>';
        setFormMsg(error && error.message ? error.message : 'Could not load misc pages from GitHub.', 'error');
      });
  }

  function openEditMiscItem(item) {
    if (!item || !item.path) {
      setFormMsg('Pick a misc page first.', 'error');
      return Promise.resolve(false);
    }
    if (state.loadingEdit) return Promise.resolve(false);
    state.loadingEdit = true;
    setFormMsg('loading misc page…', '');
    return getFile(item.path)
      .then(function (fileData) {
        state.loadingEdit = false;
        if (!fileData) throw new Error('Could not find that misc page file.');
        var parsed = parseOc(fileData.text);
        var data = parsed.data || {};
        resetForm();
        state.editing = {
          kind: 'misc',
          path: item.path,
          sha: fileData.sha,
          existingImage: typeof data.image === 'string' ? data.image.trim() : '',
        };
        resetDeleteConfirm();
        setMode('misc');
        if (miscNameInput) miscNameInput.value = data.name || miscLabelFromFile(item.name);
        setTeamChoice(miscCategorySelect, miscCategoryOther, data.category || '');
        setTeamChoice(miscSourceSelect, miscSourceOther, data.source || '');
        syncMiscOthers();
        if (miscColorInput) miscColorInput.value = data.color || '';
        if (miscShortInput) miscShortInput.value = data.short || '';
        if (miscTagsInput) miscTagsInput.value = Array.isArray(data.tags) ? data.tags.join(', ') : '';
        if (miscTextInput) miscTextInput.value = parsed.body || MISC_TEXT_TEMPLATE;
        if (state.editing.existingImage) {
          state.misc.image = {
            existing: true,
            path: state.editing.existingImage,
            url: state.editing.existingImage,
          };
          state.misc.imageUrl = state.editing.existingImage;
        }
        var savedGallery = Array.isArray(data.gallery) ? data.gallery : [];
        savedGallery.forEach(function (token) {
          if (typeof token !== 'string' || !token || token.indexOf('post:') === 0) return;
          if (token.charAt(0) === '/' || /^https?:\/\//.test(token)) {
            state.misc.gallerySeq += 1;
            state.misc.gallery.push({
              id: 'mg' + state.misc.gallerySeq,
              kind: 'image',
              path: token,
              url: token,
            });
          }
        });
        setFormMsg('', '');
        showEditingBanner('editing misc page: ' + (data.name || miscLabelFromFile(item.name)));
        updatePreview();
        return true;
      })
      .catch(function (error) {
        state.loadingEdit = false;
        setFormMsg(error && error.message ? error.message : 'Could not load that misc page.', 'error');
        return false;
      });
  }

  function enterEditMisc() {
    if (state.loadingEdit) return;
    var item = selectedManageMisc();
    if (!item) {
      setFormMsg('Pick a misc page first.', 'error');
      return;
    }
    openEditMiscItem(item);
  }

  function handleDeleteMisc() {
    if (!deleteMiscBtn) return;
    var item = selectedManageMisc();
    if (!item) {
      setFormMsg('Pick a misc page to delete first.', 'error');
      return;
    }
    var key = 'misc:' + item.path;
    if (state.pendingDelete !== key) {
      resetDeleteConfirm();
      state.pendingDelete = key;
      deleteMiscBtn.textContent = 'confirm delete misc page';
      deleteMiscBtn.classList.add('is-armed');
      setFormMsg('Press "confirm delete misc page" again to remove this page. This cannot be undone from this page.', '');
      return;
    }
    state.pendingDelete = '';
    deleteMiscBtn.disabled = true;
    if (editMiscBtn) editMiscBtn.disabled = true;
    deleteMiscBtn.textContent = 'deleting…';
    api('/repos/' + REPO + '/contents/' + encodeURI(item.path), {
      method: 'DELETE',
      body: {
        message: 'Delete misc page: ' + item.name.replace(/\.md$/i, ''),
        sha: item.sha,
        branch: BRANCH,
      },
    })
      .then(function (res) {
        if (!res.ok) throw new Error(apiError(res));
        resetDeleteConfirm();
        deleteMiscBtn.disabled = false;
        if (editMiscBtn) editMiscBtn.disabled = false;
        state.manageMisc = null;
        loadManageMisc();
        setOkHtml('misc page deleted! the wiki updates in about a minute. <a class="text-link" href="/wiki/">open the wiki</a>');
      })
      .catch(function (error) {
        deleteMiscBtn.disabled = false;
        if (editMiscBtn) editMiscBtn.disabled = false;
        resetDeleteConfirm();
        setFormMsg(error && error.message ? error.message : 'Could not delete that misc page. Try again.', 'error');
      });
  }

  function miscMarkdown(fields) {
    var lines = ['---'];
    lines.push('name: ' + yamlScalar(fields.name));
    if (fields.category) lines.push('category: ' + yamlScalar(fields.category));
    if (fields.source) lines.push('source: ' + yamlScalar(fields.source));
    if (fields.image) lines.push('image: ' + fields.image);
    if (fields.color) lines.push('color: "' + fields.color + '"');
    if (fields.short) lines.push('short: ' + yamlScalar(fields.short));
    if (fields.gallery && fields.gallery.length) {
      lines.push('gallery: [' + fields.gallery.join(', ') + ']');
    }
    if (fields.tags && fields.tags.length) lines.push('tags: [' + fields.tags.join(', ') + ']');
    lines.push('---');
    return lines.join('\n') + '\n\n' + String(fields.body || '').replace(/\r\n/g, '\n').trim() + '\n';
  }

  function uploadMiscImage(label) {
    if (!state.misc.image) return Promise.resolve('');
    if (state.misc.image.existing) return Promise.resolve(state.misc.image.path || '');
    var seed = slugify(label) || 'misc';
    var attempt = 1;

    function chooseName() {
      var candidate = (attempt === 1 ? seed : seed + '-' + attempt) + '.' + state.misc.image.ext;
      return fileExists('assets/images/' + candidate).then(function (found) {
        if (found) {
          attempt++;
          return chooseName();
        }
        return candidate;
      });
    }

    return chooseName().then(function (name) {
      var path = 'assets/images/' + name;
      return uploadImageFile(state.misc.image.blob, path, 'Add image for ' + label).then(function () {
        return '/' + path;
      });
    });
  }

  function uploadMiscGallery(label) {
    var seed = slugify(label) || 'misc';
    var counter = 0;
    var entries = [];
    var chain = Promise.resolve();
    (state.misc.gallery || []).forEach(function (item) {
      chain = chain.then(function () {
        if (item.kind === 'image') {
          if (item.path) entries.push(item.path);
          return null;
        }
        if (item.kind !== 'new' || !item.blob) return null;
        function chooseName() {
          counter++;
          var candidate = seed + '-gallery-' + counter + '.' + item.ext;
          return fileExists('assets/images/' + candidate).then(function (found) {
            if (found) return chooseName();
            var path = 'assets/images/' + candidate;
            return uploadImageFile(item.blob, path, 'Add gallery image for ' + label).then(function () {
              entries.push('/' + path);
            });
          });
        }
        return chooseName();
      });
    });
    return chain.then(function () {
      return entries.slice(0, 10);
    });
  }

  function publishMisc() {
    var missing = [];
    var name = miscNameInput ? miscNameInput.value.trim() : '';
    if (!name) missing.push('page name');
    var category = readMiscChoice(miscCategorySelect, miscCategoryOther);
    if (!category) missing.push('category');
    var source = readMiscChoice(miscSourceSelect, miscSourceOther);
    if (!source) missing.push('source');
    var color = miscColorInput ? miscColorInput.value.trim() : '';
    var colorBad = !!(color && !/^#[0-9a-fA-F]{3,8}$/.test(color));
    if (missing.length) {
      setFormMsg('Fill in the required misc page fields before publishing: ' + missing.join(', ') + '.', 'error');
      return;
    }
    if (colorBad) {
      setFormMsg('The card colour should look like #189E7E, or leave it blank.', 'error');
      return;
    }
    var fields = {
      name: name,
      category: category,
      source: source,
      color: color,
      short: miscShortInput ? miscShortInput.value.trim() : '',
      tags: readMiscTags(),
      body: miscTextInput ? miscTextInput.value : '',
      image: '',
      gallery: [],
    };
    var editingMisc = state.editing && state.editing.kind === 'misc' ? state.editing : null;

    if (editingMisc) {
      startBusy();
      uploadMiscImage(name)
        .then(function (imagePath) {
          fields.image = imagePath || editingMisc.existingImage || '';
          return uploadMiscGallery(name);
        })
        .then(function (galleryItems) {
          fields.gallery = galleryItems;
          return putFile(editingMisc.path, miscMarkdown(fields), 'Update misc page: ' + name, editingMisc.sha);
        })
        .then(function () {
          stopBusy();
          state.manageMisc = null;
          exitEdit('misc');
          setOkHtml('changes saved! the wiki updates in about a minute. <a class="text-link" href="/wiki/">open the wiki</a>');
        })
        .catch(function (error) {
          stopBusy();
          setFormMsg(error && error.message ? error.message : 'Something went wrong. Try again.', 'error');
        });
      return;
    }

    startBusy();
    var base = slugify(name) || 'misc-page';
    var chosen = '';
    var attempt = 1;

    function chooseFile() {
      var candidate = attempt === 1 ? base : base + '-' + attempt;
      return fileExists('content/misc/' + candidate + '.md').then(function (found) {
        if (found) {
          attempt++;
          return chooseFile();
        }
        chosen = candidate;
      });
    }

    chooseFile()
      .then(function () {
        return uploadMiscImage(name);
      })
      .then(function (imagePath) {
        if (imagePath) fields.image = imagePath;
        return uploadMiscGallery(name);
      })
      .then(function (galleryItems) {
        fields.gallery = galleryItems;
        return putFile('content/misc/' + chosen + '.md', miscMarkdown(fields), 'Add misc page: ' + name);
      })
      .then(function () {
        stopBusy();
        clearCurrentDraft();
        resetForm();
        if (formMsg) {
          formMsg.className = 'compose-msg is-ok';
          formMsg.innerHTML =
            'misc page added! the wiki updates in about a minute. <a class="text-link" href="/wiki/' +
            esc(slugify(category) || 'others') +
            '/">open the ' +
            esc(category) +
            ' section</a>';
        }
      })
      .catch(function (error) {
        stopBusy();
        setFormMsg(error && error.message ? error.message : 'Something went wrong. Try again.', 'error');
      });
  }

  /* ---------- teams ---------- */

  function syncOtherInput(select, input) {
    if (!input) return;
    var on = !!select && select.value === '__other';
    input.hidden = !on;
    if (!on) input.value = '';
  }

  function syncTeamOthers() {
    syncOtherInput(teamStorySelect, teamStoryOther);
    syncOtherInput(teamTacticsSelect, teamTacticsOther);
    syncOtherInput(teamCoachSelect, teamCoachOther);
    syncOtherInput(teamMemberSelect, teamMemberOther);
    if (teamMemberOtherFields) {
      teamMemberOtherFields.hidden = !(teamMemberSelect && teamMemberSelect.value === '__other');
    }
  }

  function readTeamRef(select, other) {
    var value = select ? select.value : '';
    if (!value) return null;
    if (value === '__other') {
      var name = other ? other.value.replace(/\s+/g, ' ').trim() : '';
      return name ? { name: name, oc: '' } : null;
    }
    if (value.indexOf('oc:') === 0) {
      var slug = value.slice(3);
      var oc = teamOcs.filter(function (item) {
        return item.slug === slug;
      })[0];
      return { name: oc ? oc.name : slug, oc: slug };
    }
    return { name: value, oc: '' };
  }

  function syncTeamMembers() {
    var members = state.team.members || [];
    if (teamCaptainSelect) {
      var current = teamCaptainSelect.value;
      teamCaptainSelect.innerHTML = '';
      var none = document.createElement('option');
      none.value = '';
      none.textContent = 'no captain';
      teamCaptainSelect.appendChild(none);
      members.forEach(function (member) {
        var opt = document.createElement('option');
        opt.value = member.id;
        opt.textContent = member.name;
        teamCaptainSelect.appendChild(opt);
      });
      var valid = members.some(function (member) {
        return member.id === current;
      });
      teamCaptainSelect.value = valid ? current : '';
      if (window.zayRefreshPicker) window.zayRefreshPicker(teamCaptainSelect);
    }
    if (!teamMembersList) return;
    teamMembersList.innerHTML = '';
    teamMembersList.hidden = !members.length;
    var captainId = teamCaptainSelect ? teamCaptainSelect.value : '';
    members.forEach(function (member) {
      var li = document.createElement('li');
      li.className = 'compose-team-item';
      if (member.image && member.image.url) {
        var thumb = document.createElement('img');
        thumb.className = 'compose-team-item-thumb';
        thumb.src = member.image.url;
        thumb.alt = '';
        li.appendChild(thumb);
      }
      var name = document.createElement('span');
      name.className = 'compose-team-item-name';
      name.textContent = member.name;
      li.appendChild(name);
      if (member.id === captainId) {
        var star = document.createElement('span');
        star.className = 'fm-star';
        star.textContent = '★';
        star.title = 'captain';
        li.appendChild(star);
      }
      var meta = document.createElement('span');
      meta.className = 'compose-team-item-meta';
      var metaBits = [member.oc ? 'wiki character' : 'custom'];
      if (member.position) metaBits.push(member.position);
      if (member.element) metaBits.push(member.element);
      meta.textContent = metaBits.join(' · ');
      li.appendChild(meta);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'link-btn';
      remove.setAttribute('data-team-member-remove', member.id);
      remove.textContent = 'remove';
      li.appendChild(remove);
      teamMembersList.appendChild(li);
    });
  }

  function addTeamMember() {
    var value = teamMemberSelect ? teamMemberSelect.value : '';
    if (!value) {
      setFormMsg('Pick a character or choose Other and write a name.', 'error');
      return;
    }
    var ref = readTeamRef(teamMemberSelect, teamMemberOther);
    if (!ref || !ref.name) {
      setFormMsg('Write the member name, or pick a character.', 'error');
      return;
    }
    if (
      ref.oc &&
      state.team.members.some(function (member) {
        return member.oc === ref.oc;
      })
    ) {
      setFormMsg(ref.name + ' is already on the team.', 'error');
      return;
    }
    var position = '';
    var element = '';
    var image = null;
    if (!ref.oc) {
      position = teamMemberPosition ? teamMemberPosition.value : '';
      element = teamMemberElement ? teamMemberElement.value : '';
      image = state.team.memberImage || null;
    }
    state.team.seq += 1;
    state.team.members.push({
      id: 'm' + state.team.seq,
      name: ref.name,
      oc: ref.oc || '',
      position: position,
      element: element,
      image: image,
    });
    state.team.memberImage = null;
    teamMemberSelect.value = '';
    if (teamMemberOther) teamMemberOther.value = '';
    [teamMemberPosition, teamMemberElement].forEach(function (el) {
      if (el) el.value = '';
      if (el && window.zayRefreshPicker) window.zayRefreshPicker(el);
    });
    clearTeamMemberPicture();
    syncTeamOthers();
    if (window.zayRefreshPicker) window.zayRefreshPicker(teamMemberSelect);
    setFormMsg('', '');
    syncTeamMembers();
    updatePreview();
  }

  function syncTeamFormations() {
    var items = state.team.formations || [];
    if (!teamFormationsList) return;
    teamFormationsList.innerHTML = '';
    teamFormationsList.hidden = !items.length;
    items.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'compose-team-item';
      if (item.image && item.image.url) {
        var thumb = document.createElement('img');
        thumb.className = 'compose-team-item-thumb';
        thumb.src = item.image.url;
        thumb.alt = '';
        li.appendChild(thumb);
      }
      var name = document.createElement('span');
      name.className = 'compose-team-item-name';
      name.textContent = item.name || item.shape;
      li.appendChild(name);
      var bits = [];
      if (item.name && item.shape) bits.push(item.shape);
      if (item.of) bits.push('OF ' + '★'.repeat(item.of));
      if (item.df) bits.push('DF ' + '★'.repeat(item.df));
      if (bits.length) {
        var tag = document.createElement('span');
        tag.className = 'compose-team-item-meta';
        tag.textContent = bits.join(' · ');
        li.appendChild(tag);
      }
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'link-btn';
      remove.setAttribute('data-team-formation-remove', item.id);
      remove.textContent = 'remove';
      li.appendChild(remove);
      teamFormationsList.appendChild(li);
    });
  }

  function addTeamFormation() {
    var shape = teamFormationSelect ? teamFormationSelect.value : '';
    if (!shape) {
      setFormMsg('Pick a formation layout.', 'error');
      return;
    }
    var name = teamFormationName ? teamFormationName.value.trim() : '';
    var of = teamFormationOf ? Number(teamFormationOf.value) || 0 : 0;
    var df = teamFormationDf ? Number(teamFormationDf.value) || 0 : 0;
    var description = teamFormationDesc ? teamFormationDesc.value.trim() : '';
    var exists = state.team.formations.some(function (item) {
      return item.shape === shape && String(item.name || '') === name;
    });
    if (exists) {
      setFormMsg('That formation is already on the list.', 'error');
      return;
    }
    state.team.seq += 1;
    var image = state.team.formationImage || null;
    state.team.formationImage = null;
    state.team.formations.push({
      id: 'f' + state.team.seq,
      shape: shape,
      name: name,
      of: of,
      df: df,
      description: description,
      image: image,
    });
    if (teamFormationName) teamFormationName.value = '';
    if (teamFormationDesc) teamFormationDesc.value = '';
    if (teamFormationImageInput) teamFormationImageInput.value = '';
    [teamFormationOf, teamFormationDf].forEach(function (el) {
      if (el) el.value = '';
      if (el && window.zayRefreshPicker) window.zayRefreshPicker(el);
    });
    syncTeamFormationImage();
    setFormMsg('', '');
    syncTeamFormations();
    updatePreview();
  }

  function revokeTeamItemUrl(item) {
    if (item && item.url && !item.existing) {
      try {
        URL.revokeObjectURL(item.url);
      } catch (error) {}
    }
  }

  function syncTeamLogo() {
    var item = state.team.logo;
    if (teamLogoNote) {
      if (state.team.logoBusy > 0) {
        teamLogoNote.textContent = 'preparing logo…';
        teamLogoNote.hidden = false;
      } else {
        teamLogoNote.textContent = '';
        teamLogoNote.hidden = true;
      }
    }
    if (!teamLogoList) return;
    teamLogoList.innerHTML = '';
    teamLogoList.hidden = !item;
    if (!item) return;
    var li = document.createElement('li');
    li.className = 'compose-team-kit-item';
    var img = document.createElement('img');
    img.src = item.url;
    img.alt = '';
    li.appendChild(img);
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'link-btn';
    remove.setAttribute('data-team-logo-remove', '');
    remove.textContent = 'remove';
    li.appendChild(remove);
    teamLogoList.appendChild(li);
  }

  function clearTeamLogo() {
    if (state.team.logo) revokeTeamItemUrl(state.team.logo);
    state.team.logo = null;
    state.team.logoBusy = 0;
    if (teamLogoInput) teamLogoInput.value = '';
    syncTeamLogo();
  }

  function syncTeamFormationImage() {
    if (!teamFormationImageNote) return;
    var item = state.team.formationImage;
    teamFormationImageNote.textContent = item ? 'formation picture ready: click "add formation" to put it on the list before you save.' : '';
    teamFormationImageNote.hidden = !item;
    if (teamFormationImageClear) teamFormationImageClear.hidden = !item;
  }

  function clearTeamFormationImage() {
    if (state.team.formationImage) revokeTeamItemUrl(state.team.formationImage);
    state.team.formationImage = null;
    if (teamFormationImageInput) teamFormationImageInput.value = '';
    syncTeamFormationImage();
  }

  function syncTeamTacticImage() {
    if (!teamTacticImageNote) return;
    var item = state.team.tacticImage;
    teamTacticImageNote.textContent = item ? 'tactic picture ready: write the tactic name and click "add tactic" to put it on the list before you save.' : '';
    teamTacticImageNote.hidden = !item;
    if (teamTacticImageClear) teamTacticImageClear.hidden = !item;
  }

  function clearTeamTacticImage() {
    if (state.team.tacticImage) revokeTeamItemUrl(state.team.tacticImage);
    state.team.tacticImage = null;
    if (teamTacticImageInput) teamTacticImageInput.value = '';
    syncTeamTacticImage();
  }

  function syncTeamMemberPicture() {
    if (!teamMemberPictureNote) return;
    var item = state.team.memberImage;
    teamMemberPictureNote.textContent = item ? 'member picture ready: click "add member" to put it on the list before you save.' : '';
    teamMemberPictureNote.hidden = !item;
    if (teamMemberPictureClear) teamMemberPictureClear.hidden = !item;
  }

  function clearTeamMemberPicture() {
    if (state.team.memberImage) revokeTeamItemUrl(state.team.memberImage);
    state.team.memberImage = null;
    if (teamMemberPictureInput) teamMemberPictureInput.value = '';
    syncTeamMemberPicture();
  }

  function syncTeamTactics() {
    var items = state.team.tacticItems || [];
    if (!teamTacticsList) return;
    teamTacticsList.innerHTML = '';
    teamTacticsList.hidden = !items.length;
    items.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'compose-team-item';
      if (item.image && item.image.url) {
        var thumb = document.createElement('img');
        thumb.className = 'compose-team-item-thumb';
        thumb.src = item.image.url;
        thumb.alt = '';
        li.appendChild(thumb);
      }
      var name = document.createElement('span');
      name.className = 'compose-team-item-name';
      name.textContent = item.name || 'tactic';
      li.appendChild(name);
      if (item.description) {
        var meta = document.createElement('span');
        meta.className = 'compose-team-item-meta';
        meta.textContent = item.description;
        li.appendChild(meta);
      }
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'link-btn';
      remove.setAttribute('data-team-tactic-remove', item.id);
      remove.textContent = 'remove';
      li.appendChild(remove);
      teamTacticsList.appendChild(li);
    });
  }

  function addTeamTactic() {
    var name = teamTacticName ? teamTacticName.value.trim() : '';
    var description = teamTacticDesc ? teamTacticDesc.value.trim() : '';
    if (!name) {
      setFormMsg('Write the tactic name.', 'error');
      return;
    }
    state.team.seq += 1;
    var image = state.team.tacticImage || null;
    state.team.tacticImage = null;
    state.team.tacticItems.push({ id: 't' + state.team.seq, name: name, description: description, image: image });
    if (teamTacticName) teamTacticName.value = '';
    if (teamTacticDesc) teamTacticDesc.value = '';
    if (teamTacticImageInput) teamTacticImageInput.value = '';
    syncTeamTacticImage();
    setFormMsg('', '');
    syncTeamTactics();
    updatePreview();
  }

  function handleTeamImageUpload(input, target, after) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setFormMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
      input.value = '';
      return;
    }
    state.team.pendingImages += 1;
    setFormMsg('preparing image…', '');
    prepareImage(file)
      .then(function (out) {
        state.team.pendingImages = Math.max(0, state.team.pendingImages - 1);
        var item = {
          blob: out.blob,
          ext: out.ext,
          url: URL.createObjectURL(out.blob),
          name: file.name || 'image',
        };
        if (target === 'logo') {
          if (state.team.logo) revokeTeamItemUrl(state.team.logo);
          state.team.logo = item;
        } else if (target === 'formation') {
          if (state.team.formationImage) revokeTeamItemUrl(state.team.formationImage);
          state.team.formationImage = item;
        } else if (target === 'tactic') {
          if (state.team.tacticImage) revokeTeamItemUrl(state.team.tacticImage);
          state.team.tacticImage = item;
        } else if (target === 'member') {
          if (state.team.memberImage) revokeTeamItemUrl(state.team.memberImage);
          state.team.memberImage = item;
        }
        setFormMsg(out.note || '', '');
        after();
        updatePreview();
      })
      .catch(function (error) {
        state.team.pendingImages = Math.max(0, state.team.pendingImages - 1);
        input.value = '';
        after();
        setFormMsg(error && error.message ? error.message : 'Could not read that image. Try another file.', 'error');
      });
  }

  function revokeTeamKitUrl(item) {
    if (item && item.url && !item.existing) {
      try {
        URL.revokeObjectURL(item.url);
      } catch (error) {}
    }
  }

  function clearTeamKit() {
    (state.team.kit || []).forEach(revokeTeamKitUrl);
    state.team.kit = [];
    state.team.kitBusy = 0;
    state.team.kitRun += 1;
  }

  function syncTeamKit() {
    var items = state.team.kit || [];
    if (teamKitNote) {
      var note = '';
      if (state.team.kitBusy > 0) note = 'preparing kit photos…';
      else if (items.length) note = items.length + ' of 5 kit photos';
      if (items.length >= 5) note = 'the kit list is full (5 of 5 photos).';
      teamKitNote.textContent = note;
      teamKitNote.hidden = !note;
      teamKitNote.className = 'compose-hint' + (items.length >= 5 ? ' is-error' : '');
    }
    if (!teamKitList) return;
    teamKitList.innerHTML = '';
    teamKitList.hidden = !items.length;
    items.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'compose-team-kit-item';
      var img = document.createElement('img');
      img.src = item.url || item.path || '';
      img.alt = '';
      li.appendChild(img);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'link-btn';
      remove.setAttribute('data-team-kit-remove', item.id);
      remove.textContent = 'remove';
      li.appendChild(remove);
      teamKitList.appendChild(li);
    });
  }

  function updateTeamPreview() {
    if (!preview) return;
    var name = teamNameInput ? teamNameInput.value.trim() : '';
    var storyValue = teamStorySelect ? teamStorySelect.value : '';
    var story = storyValue === '__other' ? (teamStoryOther ? teamStoryOther.value.trim() : '') : storyValue;
    var fic = story ? findFic(story) : null;
    var tacticsValue = teamTacticsSelect ? teamTacticsSelect.value : '';
    var tactics = tacticsValue === '__other' ? (teamTacticsOther ? teamTacticsOther.value.trim() : '') : tacticsValue;
    var coach = readTeamRef(teamCoachSelect, teamCoachOther);
    var captainId = teamCaptainSelect ? teamCaptainSelect.value : '';
    var captain = state.team.members.filter(function (member) {
      return member.id === captainId;
    })[0] || null;
    var facts = [];
    if (story) facts.push('<div>story: ' + esc(fic ? fic.title : story) + '</div>');
    if (coach && coach.name) facts.push('<div>coach: ' + esc(coach.name) + '</div>');
    if (captain && captain.name) facts.push('<div>captain: ' + esc(captain.name) + ' ★</div>');
    if (tactics) facts.push('<div>tactics: ' + esc(tactics) + '</div>');
    var membersHtml = state.team.members.length
      ? '<div class="tags">' + state.team.members.map(function (member) {
          return '<span class="tag tag-static">' + esc(member.name) + (captain && captain.id === member.id ? ' ★' : '') + '</span>';
        }).join('') + '</div>'
      : '';
    var formationsHtml = state.team.formations.length
      ? '<div class="compose-hint">' + state.team.formations.map(function (item) {
          var bits = [];
          if (item.of) bits.push('OF ' + '★'.repeat(item.of));
          if (item.df) bits.push('DF ' + '★'.repeat(item.df));
          if (item.description) bits.push(item.description);
          return '<div>formation: ' + esc(item.name || item.shape) + (item.name ? ' (' + esc(item.shape) + ')' : '') +
            (bits.length ? ' — ' + esc(bits.join(' · ')) : '') + '</div>';
        }).join('') + '</div>'
      : '';
    var tacticsHtml = state.team.tacticItems.length
      ? '<div class="compose-hint">' + state.team.tacticItems.map(function (item) {
          return '<div>tactic: ' + esc(item.name) + (item.description ? ' — ' + esc(item.description) : '') + '</div>';
        }).join('') + '</div>'
      : '';
    var kitHtml = state.team.kit.length
      ? '<div class="compose-team-kit-preview">' + state.team.kit.map(function (item) {
          return '<img src="' + esc(item.url) + '" alt="">';
        }).join('') + '</div>'
      : '';
    preview.innerHTML =
      '<article class="post post--chapter">' +
      '<header class="post-head"><span class="post-kind">team</span><time class="post-date">' +
      esc(fic ? fic.title : 'team') +
      '</time></header>' +
      '<h2 class="post-title">' +
      esc(name || 'team name') +
      '</h2>' +
      (state.team.logo && state.team.logo.url ? '<div class="compose-team-logo-preview"><img src="' + esc(state.team.logo.url) + '" alt=""></div>' : '') +
      (facts.length ? '<div class="compose-hint">' + facts.join('') + '</div>' : '') +
      (membersHtml ? '<div class="compose-hint"><div>members:</div>' + membersHtml + '</div>' : '') +
      formationsHtml +
      tacticsHtml +
      kitHtml +
      '</article>';
  }

  function publishTeam() {
    var name = teamNameInput ? teamNameInput.value.trim() : '';
    if (!name) {
      setFormMsg('Enter the team name before publishing.', 'error');
      if (teamNameInput) teamNameInput.focus();
      return;
    }
    if (state.team.pendingImages > 0) {
      setFormMsg('Wait for the picture to finish preparing, then add it or remove it, then save again.', 'error');
      return;
    }
    if (state.team.kitBusy > 0) {
      setFormMsg('Wait for the kit photos to finish, then save again.', 'error');
      return;
    }
    if (state.team.memberImage) {
      setFormMsg('You picked a member picture but did not add it. Click "add member" first, then save again.', 'error');
      return;
    }
    if (state.team.formationImage) {
      setFormMsg('You picked a formation picture but did not add it. Click "add formation" first, then save again.', 'error');
      return;
    }
    if (state.team.tacticImage) {
      setFormMsg('You picked a tactic picture but did not add it. Write the tactic name and click "add tactic", then save again.', 'error');
      return;
    }
    var storyValue = teamStorySelect ? teamStorySelect.value : '';
    var story = storyValue === '__other' ? (teamStoryOther ? teamStoryOther.value.trim() : '') : storyValue;
    var tacticsValue = teamTacticsSelect ? teamTacticsSelect.value : '';
    var tactics = tacticsValue === '__other' ? (teamTacticsOther ? teamTacticsOther.value.trim() : '') : tacticsValue;
    var coach = readTeamRef(teamCoachSelect, teamCoachOther);
    var captainId = teamCaptainSelect ? teamCaptainSelect.value : '';
    var captainMember = state.team.members.filter(function (member) {
      return member.id === captainId;
    })[0] || null;
    var detailsRaw = teamDetailsInput ? teamDetailsInput.value : '';
    var details =
      trimText(detailsRaw) && trimText(detailsRaw) !== trimText(TEAM_TEXT_TEMPLATE) ? detailsRaw.trim() : '';
    var editingTeam = state.editing && state.editing.kind === 'team' ? state.editing : null;
    var rawTeam = editingTeam && editingTeam.raw && typeof editingTeam.raw === 'object' ? editingTeam.raw : null;
    function keepRefImage(out, rawRef) {
      if (!out || !rawRef || typeof rawRef !== 'object' || !rawRef.image) return out;
      var sameOc = out.oc && String(rawRef.oc || '') === out.oc;
      var sameName =
        !out.oc &&
        String(rawRef.name || '').trim().toLowerCase() === String(out.name || '').trim().toLowerCase();
      if (sameOc || sameName) out.image = String(rawRef.image).trim();
      return out;
    }
    var payload = {
      name: name,
      story: story || '',
      details: details,
      coach: keepRefImage(coach ? { name: coach.name, oc: coach.oc || '' } : null, rawTeam && rawTeam.coach),
      captain: keepRefImage(
        captainMember ? { name: captainMember.name, oc: captainMember.oc || '' } : null,
        rawTeam && rawTeam.captain
      ),
      members: state.team.members.map(function (member) {
        var out = { name: member.name, oc: member.oc || '' };
        if (member.position) out.position = member.position;
        if (member.element) out.element = member.element;
        if (member.gender) out.gender = member.gender;
        if (member.year) out.year = member.year;
        if (member.number) out.number = member.number;
        return out;
      }),
      logo: '',
      formations: state.team.formations.map(function (item) {
        return {
          shape: item.shape,
          name: item.name || '',
          of: item.of || 0,
          df: item.df || 0,
          description: item.description || '',
          image: '',
        };
      }),
      tactics: tactics || '',
      tacticItems: state.team.tacticItems.map(function (item) {
        return { name: item.name || '', description: item.description || '', image: '' };
      }),
      kit: [],
    };
    startBusy();
    var base = slugify(name) || 'team';
    var chosen = editingTeam ? editingTeam.path.split('/').pop().replace(/\.json$/i, '') : '';
    var attempt = 1;

    function chooseFile() {
      if (editingTeam) return Promise.resolve();
      var candidate = attempt === 1 ? base : base + '-' + attempt;
      return fileExists('content/teams/' + candidate + '.json').then(function (found) {
        if (found) {
          attempt++;
          return chooseFile();
        }
        chosen = candidate;
      });
    }

    function uploadKitPhoto(item, index) {
      if (item.existing) {
        if (item.path) payload.kit.push(item.path);
        return Promise.resolve();
      }
      function pickName(n) {
        var candidate = 'team-' + chosen + '-kit-' + n + '.' + item.ext;
        return fileExists('assets/images/' + candidate).then(function (found) {
          if (found) return pickName(n + 1);
          return candidate;
        });
      }
      return pickName(index + 1).then(function (filename) {
        var path = 'assets/images/' + filename;
        return uploadImageFile(item.blob, path, 'Add kit photo for ' + name).then(function () {
          payload.kit.push('/' + path);
        });
      });
    }

    function uploadKit() {
      return state.team.kit.reduce(function (chain, item, index) {
        return chain.then(function () {
          return uploadKitPhoto(item, index);
        });
      }, Promise.resolve());
    }

    function uploadTeamAsset(item, baseName, message, count) {
      var n = count || 1;
      function pickName(attempt) {
        var candidate = 'team-' + chosen + '-' + baseName + (n > 1 ? '-' + n : '') + (attempt === 1 ? '' : '-' + attempt) + '.' + item.ext;
        return fileExists('assets/images/' + candidate).then(function (found) {
          if (found) return pickName(attempt + 1);
          return candidate;
        });
      }
      return pickName(1).then(function (filename) {
        var path = 'assets/images/' + filename;
        return uploadImageFile(item.blob, path, message).then(function () {
          return '/' + path;
        });
      });
    }

    function uploadLogo() {
      if (!state.team.logo) return Promise.resolve();
      if (state.team.logo.existing) {
        payload.logo = state.team.logo.path || '';
        return Promise.resolve();
      }
      return uploadTeamAsset(state.team.logo, 'logo', 'Add logo for ' + name).then(function (path) {
        payload.logo = path;
      });
    }

    function uploadFormationImages() {
      return state.team.formations.reduce(function (chain, item, index) {
        if (!item.image) return chain;
        if (item.image.existing) {
          payload.formations[index].image = item.image.path || '';
          return chain;
        }
        return chain.then(function () {
          return uploadTeamAsset(item.image, 'formation', 'Add formation picture for ' + name, index + 1).then(function (path) {
            payload.formations[index].image = path;
          });
        });
      }, Promise.resolve());
    }

    function uploadTacticImages() {
      return state.team.tacticItems.reduce(function (chain, item, index) {
        if (!item.image) return chain;
        if (item.image.existing) {
          payload.tacticItems[index].image = item.image.path || '';
          return chain;
        }
        return chain.then(function () {
          return uploadTeamAsset(item.image, 'tactic', 'Add tactic picture for ' + name, index + 1).then(function (path) {
            payload.tacticItems[index].image = path;
          });
        });
      }, Promise.resolve());
    }

    function uploadMemberImages() {
      return state.team.members.reduce(function (chain, item, index) {
        if (!item.image) return chain;
        if (item.image.existing) {
          payload.members[index].image = item.image.path || '';
          return chain;
        }
        return chain.then(function () {
          return uploadTeamAsset(item.image, 'member', 'Add member picture for ' + name, index + 1).then(function (path) {
            payload.members[index].image = path;
          });
        });
      }, Promise.resolve());
    }

    chooseFile()
      .then(uploadLogo)
      .then(uploadKit)
      .then(uploadFormationImages)
      .then(uploadTacticImages)
      .then(uploadMemberImages)
      .then(function () {
        if (editingTeam) {
          return putFile(
            editingTeam.path,
            JSON.stringify(Object.assign({}, rawTeam || {}, payload), null, 2) + '\n',
            'Update team: ' + name,
            editingTeam.sha
          );
        }
        return putFile(
          'content/teams/' + chosen + '.json',
          JSON.stringify(payload, null, 2) + '\n',
          'Add team: ' + name
        );
      })
      .then(function () {
        stopBusy();
        if (editingTeam) {
          var teamSlug = editingTeam.path.split('/').pop().replace(/\.json$/i, '');
          state.manageTeams = null;
          exitEdit('team');
          setOkHtml(
            'changes saved! the teams page updates in about a minute. <a class="text-link" href="/teams/' +
              esc(encodeURIComponent(teamSlug)) +
              '/">open the team page</a>'
          );
          return;
        }
        clearCurrentDraft();
        resetForm();
        if (formMsg) {
          formMsg.className = 'compose-msg is-ok';
          formMsg.innerHTML =
            'team added! the teams page updates in about a minute. <a class="text-link" href="/teams/">open the teams page</a>';
        }
      })
      .catch(function (error) {
        stopBusy();
        setFormMsg(error && error.message ? error.message : 'Something went wrong. Try again.', 'error');
      });
  }

  /* ---------- wire up ---------- */

  typeButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      setType(button.getAttribute('data-post-type'));
      queueDraftSave();
    });
  });

  modeButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var next = button.getAttribute('data-post-mode');
      if (next === state.mode) return;
      flushDraftSave();
      setMode(next);
      state.draftDirty = false;
      if (next === 'manage') {
        setDraftBar('', '', false);
        renderDraftsList();
      } else {
        restoreDraftForCurrentMode();
      }
    });
  });

  if (storySelect) {
    storySelect.addEventListener('change', syncStoryFields);
  }

  manageKindButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      setManageKind(button.getAttribute('data-manage-kind'));
    });
  });

  if (managePostSelect) {
    managePostSelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      updatePreview();
    });
  }

  if (manageStorySelect) {
    manageStorySelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      loadManageChapters();
    });
  }

  if (manageChapterSelect) {
    manageChapterSelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      updatePreview();
    });
  }

  if (manageFicSelect) {
    manageFicSelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      updatePreview();
    });
  }

  if (manageOcSelect) {
    manageOcSelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      updatePreview();
    });
  }

  if (manageMiscSelect) {
    manageMiscSelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      updatePreview();
    });
  }

  if (manageTeamSelect) {
    manageTeamSelect.addEventListener('change', function () {
      resetDeleteConfirm();
      setFormMsg('', '');
      updatePreview();
    });
  }

  if (editPostBtn) editPostBtn.addEventListener('click', enterEditPost);
  if (deletePostBtn) deletePostBtn.addEventListener('click', handleDeletePost);
  if (editChapterBtn) editChapterBtn.addEventListener('click', enterEditChapter);
  if (deleteChapterBtn) deleteChapterBtn.addEventListener('click', handleDeleteChapter);
  if (editStoryBtn) editStoryBtn.addEventListener('click', enterEditStory);
  if (editOcBtn) editOcBtn.addEventListener('click', enterEditOc);
  if (deleteOcBtn) deleteOcBtn.addEventListener('click', handleDeleteOc);
  if (editMiscBtn) editMiscBtn.addEventListener('click', enterEditMisc);
  if (deleteMiscBtn) deleteMiscBtn.addEventListener('click', handleDeleteMisc);
  if (editTeamBtn) editTeamBtn.addEventListener('click', enterEditTeam);
  if (deleteTeamBtn) deleteTeamBtn.addEventListener('click', handleDeleteTeam);
  if (cancelEditBtn) cancelEditBtn.addEventListener('click', cancelEdit);
  if (draftDiscardBtn) draftDiscardBtn.addEventListener('click', discardCurrentDraft);

  if (form) {
    form.addEventListener('submit', publish);
    form.addEventListener('input', function () {
      updatePreview();
      queueDraftSave();
    });
    form.addEventListener('change', function () {
      updatePreview();
      queueDraftSave();
    });
  }

  Object.keys(ocErrorFields).forEach(function (key) {
    var field = ocErrorFields[key];
    if (!field) return;
    var clearFieldError = function () {
      if (!field.classList.contains('is-invalid')) return;
      clearOcError(key);
      if (formMsg && formMsg.classList.contains('is-error')) setFormMsg('', '');
    };
    field.addEventListener('input', clearFieldError);
    field.addEventListener('change', clearFieldError);
  });

  if (imageInput) {
    imageInput.addEventListener('change', function () {
      var run = ++state.imageRun;
      clearImages();
      var files = imageInput.files ? Array.prototype.slice.call(imageInput.files) : [];
      if (!files.length) {
        state.imagesBusy = 0;
        setFormMsg('', '');
        updatePreview();
        return;
      }
      for (var fi = 0; fi < files.length; fi++) {
        if (!/^image\//.test(files[fi].type)) {
          setFormMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
          imageInput.value = '';
          updatePreview();
          return;
        }
      }
      state.imagesBusy = files.length;
      setFormMsg(files.length > 1 ? 'preparing ' + files.length + ' images…' : 'preparing image…', '');
      Promise.all(files.map(prepareImage))
        .then(function (outs) {
          if (run !== state.imageRun) return;
          state.imagesBusy = 0;
          state.images = outs.map(function (out) {
            return { blob: out.blob, ext: out.ext, url: URL.createObjectURL(out.blob) };
          });
          var notes = [];
          outs.forEach(function (out) {
            if (out.note && notes.indexOf(out.note) === -1) notes.push(out.note);
          });
          setFormMsg(notes.join(' '), '');
          updatePreview();
        })
        .catch(function (error) {
          if (run !== state.imageRun) return;
          state.imagesBusy = 0;
          clearImages();
          setFormMsg(error && error.message ? error.message : 'Could not read that image. Try another file.', 'error');
          imageInput.value = '';
          updatePreview();
        });
    });
  }

  if (chapterPhotoInput) {
    chapterPhotoInput.addEventListener('change', function () {
      if (state.chapterPhotoBusy) {
        chapterPhotoInput.value = '';
        return;
      }
      var file = chapterPhotoInput.files && chapterPhotoInput.files[0];
      if (!file) {
        setChapterPhotoNote('', '');
        return;
      }
      if (!/^image\//.test(file.type)) {
        chapterPhotoInput.value = '';
        setChapterPhotoNote('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
        return;
      }
      addChapterPhoto(file);
    });
  }

  if (chapterTextInput) {
    ['keyup', 'mouseup', 'touchend', 'input', 'blur'].forEach(function (eventName) {
      chapterTextInput.addEventListener(eventName, rememberChapterCursor);
    });
  }

  if (storyCoverInput) {
    storyCoverInput.addEventListener('change', function () {
      var run = ++state.coverRun;
      clearCover();
      var file = storyCoverInput.files && storyCoverInput.files[0];
      if (!file) {
        state.coverBusy = false;
        setFormMsg('', '');
        updatePreview();
        return;
      }
      if (!/^image\//.test(file.type)) {
        setFormMsg('That file is not an image. Pick a JPG, PNG, or WebP.', 'error');
        storyCoverInput.value = '';
        updatePreview();
        return;
      }
      state.coverBusy = true;
      setFormMsg('preparing cover…', '');
      prepareImage(file)
        .then(function (out) {
          if (run !== state.coverRun) return;
          state.coverBusy = false;
          state.cover = out;
          state.coverUrl = URL.createObjectURL(out.blob);
          setFormMsg(out.note || '', '');
          updatePreview();
        })
        .catch(function (error) {
          if (run !== state.coverRun) return;
          state.coverBusy = false;
          setFormMsg(
            error && error.message ? error.message : 'Could not read that image. Try another file.',
            'error'
          );
          storyCoverInput.value = '';
          updatePreview();
        });
    });
  }

  if (ocPortraitInput) {
    ocPortraitInput.addEventListener('change', function () {
      var run = ++state.portraitRun;
      clearPortrait();
      var file = ocPortraitInput.files && ocPortraitInput.files[0];
      if (!file) {
        state.portraitBusy = false;
        setFormMsg('', '');
        updatePreview();
        return;
      }
      if (!/^image\//.test(file.type)) {
        setFormMsg('That file is not an image. Pick a JPG, PNG, or WebP.', 'error');
        ocPortraitInput.value = '';
        updatePreview();
        return;
      }
      state.portraitBusy = true;
      setFormMsg('preparing portrait…', '');
      prepareImage(file)
        .then(function (out) {
          if (run !== state.portraitRun) return;
          state.portraitBusy = false;
          state.portrait = out;
          state.portraitUrl = URL.createObjectURL(out.blob);
          setFormMsg(out.note || '', '');
          updatePreview();
        })
        .catch(function (error) {
          if (run !== state.portraitRun) return;
          state.portraitBusy = false;
          setFormMsg(
            error && error.message ? error.message : 'Could not read that image. Try another file.',
            'error'
          );
          ocPortraitInput.value = '';
          updatePreview();
        });
    });
  }

  if (artistSelect) {
    artistSelect.addEventListener('change', function () {
      syncArtistOther();
      updatePreview();
    });
  }

  if (ocArtistSelect) {
    ocArtistSelect.addEventListener('change', function () {
      syncOcArtistOther();
      updatePreview();
    });
  }

  [
    [ocKindSelect, ocKindOtherInput],
    [ocCreatorSelect, ocCreatorOtherInput],
    [ocStorySelect, ocStoryOtherInput],
  ].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener('change', function () {
      syncArtistOtherFor(pair[0], pair[1]);
    });
  });

  if (ocGalleryInput) {
    ocGalleryInput.addEventListener('change', function () {
      var files = ocGalleryInput.files ? Array.prototype.slice.call(ocGalleryInput.files) : [];
      if (!files.length) return;
      for (var gi = 0; gi < files.length; gi++) {
        if (!/^image\//.test(files[gi].type)) {
          setFormMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
          ocGalleryInput.value = '';
          return;
        }
      }
      var current = (state.gallery || []).length;
      if (current + files.length > 10) {
        setFormMsg(
          'The gallery can hold up to 10 images. Remove some first, then pick ' +
            Math.max(0, 10 - current) +
            ' or fewer.',
          'error'
        );
        ocGalleryInput.value = '';
        return;
      }
      state.galleryBusy = files.length;
      syncOcGallery();
      setFormMsg(
        files.length > 1 ? 'preparing ' + files.length + ' gallery images…' : 'preparing gallery image…',
        ''
      );
      Promise.all(files.map(prepareImage))
        .then(function (outs) {
          state.galleryBusy = 0;
          var notes = [];
          outs.forEach(function (out, index) {
            state.gallery.push({
              id: nextGalleryId(),
              kind: 'new',
              blob: out.blob,
              ext: out.ext,
              url: URL.createObjectURL(out.blob),
              name: files[index].name || 'image ' + (index + 1),
              caption: '',
            });
            if (out.note && notes.indexOf(out.note) === -1) notes.push(out.note);
          });
          ocGalleryInput.value = '';
          setFormMsg(notes.join(' '), '');
          syncOcGallery();
          updatePreview();
          queueDraftSave();
        })
        .catch(function (error) {
          state.galleryBusy = 0;
          ocGalleryInput.value = '';
          syncOcGallery();
          setFormMsg(
            error && error.message ? error.message : 'Could not read that image. Try another file.',
            'error'
          );
        });
    });
  }

  ocMoveAddButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-oc-move-add');
      if (kind === 'hissatsu' || kind === 'gimmicks') addOcMoveRow(kind);
    });
  });

  ['hissatsu', 'gimmicks'].forEach(function (kind) {
    var body = ocMoveBodies[kind];
    if (!body) return;
    body.addEventListener('input', function (event) {
      var row = event.target && event.target.closest ? event.target.closest('[data-move-row]') : null;
      if (!row) return;
      syncOcMovesFromDom();
      updatePreview();
      queueDraftSave();
    });
    body.addEventListener('change', function (event) {
      var target = event.target;
      var row = target && target.closest ? target.closest('[data-move-row]') : null;
      if (!row) return;
      if (target && target.getAttribute && target.getAttribute('data-move-field') === 'photo') {
        handleOcMoveFile(row, target);
        return;
      }
      syncOcMovesFromDom();
      if (target && target.tagName === 'SELECT' && window.zayRefreshPicker) {
        window.zayRefreshPicker(target);
      }
      updatePreview();
      queueDraftSave();
    });
    body.addEventListener('click', function (event) {
      var target = event.target;
      var row = target && target.closest ? target.closest('[data-move-row]') : null;
      if (!row) return;
      if (target.closest('[data-move-remove]')) {
        removeOcMoveRow(kind, row.getAttribute('data-move-id'));
        return;
      }
      if (target.closest('[data-move-photo-remove]')) {
        removeOcMovePhoto(kind, row.getAttribute('data-move-id'), row);
      }
    });
  });

  if (ocGalleryAddBtn) ocGalleryAddBtn.addEventListener('click', addGalleryPost);

  if (ocGalleryList) {
    ocGalleryList.addEventListener('input', function (event) {
      var el = event.target;
      if (!el || !el.getAttribute) return;
      var id = el.getAttribute('data-oc-gallery-caption');
      if (!id) return;
      (state.gallery || []).forEach(function (item) {
        if (item.id === id) item.caption = el.value;
      });
      updatePreview();
    });
    ocGalleryList.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-oc-gallery-remove]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-oc-gallery-remove');
      state.gallery = (state.gallery || []).filter(function (item) {
        if (item.id === id) {
          if (item.kind === 'new' && item.url) {
            try {
              URL.revokeObjectURL(item.url);
            } catch (error) {}
          }
          return false;
        }
        return true;
      });
      syncOcGallery();
      updatePreview();
      queueDraftSave();
    });
  }

  ocFieldInputs.forEach(function (el) {
    if (el.tagName !== 'SELECT') return;
    el.addEventListener('change', function () {
      syncOcChoice(el);
      if (window.zayRefreshPicker) window.zayRefreshPicker(el);
    });
    var otherInput = ocOtherInputFor(el);
    if (otherInput) {
      otherInput.addEventListener('input', function () {
        updatePreview();
        queueDraftSave();
      });
    }
  });

  if (teamCaptainSelect) {
    teamCaptainSelect.addEventListener('change', function () {
      syncTeamMembers();
      updatePreview();
    });
  }

  [
    [teamStorySelect, teamStoryOther],
    [teamTacticsSelect, teamTacticsOther],
    [teamCoachSelect, teamCoachOther],
    [teamMemberSelect, teamMemberOther],
  ].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener('change', function () {
      syncOtherInput(pair[0], pair[1]);
      syncTeamOthers();
      updatePreview();
    });
  });

  if (teamMemberAddBtn) teamMemberAddBtn.addEventListener('click', addTeamMember);
  if (teamFormationAddBtn) teamFormationAddBtn.addEventListener('click', addTeamFormation);
  if (teamTacticAddBtn) teamTacticAddBtn.addEventListener('click', addTeamTactic);

  if (teamLogoInput) {
    teamLogoInput.addEventListener('change', function () {
      if (!teamLogoInput.files || !teamLogoInput.files[0]) return;
      state.team.logoBusy = 1;
      syncTeamLogo();
      handleTeamImageUpload(teamLogoInput, 'logo', function () {
        state.team.logoBusy = 0;
        syncTeamLogo();
      });
    });
  }
  if (teamLogoList) {
    teamLogoList.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-team-logo-remove]') : null;
      if (!btn) return;
      clearTeamLogo();
      updatePreview();
    });
  }
  if (teamFormationImageInput) {
    teamFormationImageInput.addEventListener('change', function () {
      handleTeamImageUpload(teamFormationImageInput, 'formation', syncTeamFormationImage);
    });
  }
  if (teamFormationImageClear) {
    teamFormationImageClear.addEventListener('click', function () {
      clearTeamFormationImage();
    });
  }
  if (teamTacticImageInput) {
    teamTacticImageInput.addEventListener('change', function () {
      handleTeamImageUpload(teamTacticImageInput, 'tactic', syncTeamTacticImage);
    });
  }
  if (teamTacticImageClear) {
    teamTacticImageClear.addEventListener('click', function () {
      clearTeamTacticImage();
    });
  }
  if (teamMemberPictureInput) {
    teamMemberPictureInput.addEventListener('change', function () {
      handleTeamImageUpload(teamMemberPictureInput, 'member', syncTeamMemberPicture);
    });
  }
  if (teamMemberPictureClear) {
    teamMemberPictureClear.addEventListener('click', function () {
      clearTeamMemberPicture();
    });
  }
  if (teamTacticsList) {
    teamTacticsList.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-team-tactic-remove]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-team-tactic-remove');
      state.team.tacticItems = state.team.tacticItems.filter(function (item) {
        if (item.id === id) {
          revokeTeamItemUrl(item.image);
          return false;
        }
        return true;
      });
      syncTeamTactics();
      updatePreview();
    });
  }

  if (teamMembersList) {
    teamMembersList.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-team-member-remove]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-team-member-remove');
      state.team.members = state.team.members.filter(function (member) {
        if (member.id === id) {
          revokeTeamItemUrl(member.image);
          return false;
        }
        return true;
      });
      syncTeamMembers();
      updatePreview();
    });
  }

  if (teamFormationsList) {
    teamFormationsList.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-team-formation-remove]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-team-formation-remove');
      state.team.formations = state.team.formations.filter(function (item) {
        if (item.id === id) {
          revokeTeamItemUrl(item.image);
          return false;
        }
        return true;
      });
      syncTeamFormations();
      updatePreview();
    });
  }

  if (teamKitList) {
    teamKitList.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-team-kit-remove]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-team-kit-remove');
      state.team.kit = state.team.kit.filter(function (item) {
        if (item.id === id) {
          revokeTeamKitUrl(item);
          return false;
        }
        return true;
      });
      syncTeamKit();
      updatePreview();
    });
  }

  if (teamKitInput) {
    teamKitInput.addEventListener('change', function () {
      var files = teamKitInput.files ? Array.prototype.slice.call(teamKitInput.files) : [];
      if (!files.length) return;
      for (var ki = 0; ki < files.length; ki++) {
        if (!/^image\//.test(files[ki].type)) {
          setFormMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
          teamKitInput.value = '';
          return;
        }
      }
      var current = (state.team.kit || []).length;
      if (current + files.length > 5) {
        setFormMsg('The kit list can hold up to 5 photos. Remove some first, then pick ' + Math.max(0, 5 - current) + ' or fewer.', 'error');
        teamKitInput.value = '';
        return;
      }
      var run = ++state.team.kitRun;
      state.team.kitBusy = files.length;
      syncTeamKit();
      setFormMsg(files.length > 1 ? 'preparing ' + files.length + ' kit photos…' : 'preparing kit photo…', '');
      Promise.all(files.map(prepareImage))
        .then(function (outs) {
          if (run !== state.team.kitRun) return;
          state.team.kitBusy = 0;
          var notes = [];
          outs.forEach(function (out, index) {
            state.team.seq += 1;
            state.team.kit.push({
              id: 'k' + state.team.seq,
              blob: out.blob,
              ext: out.ext,
              url: URL.createObjectURL(out.blob),
              name: files[index].name || 'kit photo ' + (state.team.kit.length + 1),
            });
            if (out.note && notes.indexOf(out.note) === -1) notes.push(out.note);
          });
          teamKitInput.value = '';
          setFormMsg(notes.join(' '), '');
          syncTeamKit();
          updatePreview();
        })
        .catch(function (error) {
          if (run !== state.team.kitRun) return;
          state.team.kitBusy = 0;
          teamKitInput.value = '';
          syncTeamKit();
          setFormMsg(error && error.message ? error.message : 'Could not read that image. Try another file.', 'error');
        });
    });
  }

  if (connectBtn) connectBtn.addEventListener('click', connect);
  if (miscImageInput) {
    miscImageInput.addEventListener('change', function () {
      var run = ++state.misc.imageRun;
      var file = miscImageInput.files && miscImageInput.files[0];
      if (!file) {
        state.misc.image = null;
        state.misc.imageUrl = '';
        state.misc.imageBusy = false;
        updatePreview();
        return;
      }
      if (!/^image\//.test(file.type)) {
        setFormMsg('That file is not an image. Pick a JPG, PNG, or WebP.', 'error');
        miscImageInput.value = '';
        return;
      }
      state.misc.imageBusy = true;
      setFormMsg('preparing image…', '');
      prepareImage(file)
        .then(function (out) {
          if (run !== state.misc.imageRun) return;
          state.misc.imageBusy = false;
          state.misc.image = { existing: false, blob: out.blob, ext: out.ext };
          state.misc.imageUrl = URL.createObjectURL(out.blob);
          setFormMsg(out.note || '', '');
          updatePreview();
        })
        .catch(function (error) {
          if (run !== state.misc.imageRun) return;
          state.misc.imageBusy = false;
          miscImageInput.value = '';
          setFormMsg(error && error.message ? error.message : 'Could not read that image. Try another file.', 'error');
        });
    });
  }
  if (miscGalleryInput) {
    miscGalleryInput.addEventListener('change', function () {
      var files = miscGalleryInput.files ? Array.prototype.slice.call(miscGalleryInput.files) : [];
      if (!files.length) return;
      for (var fi = 0; fi < files.length; fi++) {
        if (!/^image\//.test(files[fi].type)) {
          setFormMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', 'error');
          miscGalleryInput.value = '';
          return;
        }
      }
      var current = (state.misc.gallery || []).length;
      if (current + files.length > 10) {
        setFormMsg('The gallery can hold up to 10 images. Remove some first, then pick ' + Math.max(0, 10 - current) + ' or fewer.', 'error');
        miscGalleryInput.value = '';
        return;
      }
      state.misc.galleryBusy = files.length;
      setFormMsg(files.length > 1 ? 'preparing ' + files.length + ' gallery photos…' : 'preparing gallery photo…', '');
      Promise.all(files.map(prepareImage))
        .then(function (outs) {
          state.misc.galleryBusy = 0;
          outs.forEach(function (out, index) {
            state.misc.gallerySeq += 1;
            state.misc.gallery.push({
              id: 'mg' + state.misc.gallerySeq,
              kind: 'new',
              blob: out.blob,
              ext: out.ext,
              url: URL.createObjectURL(out.blob),
              name: files[index].name || 'gallery photo ' + state.misc.gallery.length,
            });
          });
          miscGalleryInput.value = '';
          setFormMsg('', '');
          updatePreview();
        })
        .catch(function (error) {
          state.misc.galleryBusy = 0;
          miscGalleryInput.value = '';
          setFormMsg(error && error.message ? error.message : 'Could not read that image. Try another file.', 'error');
        });
    });
  }
  if (connectBtn) connectBtn.addEventListener('click', connect);
  if (tokenInput) {
    tokenInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        connect();
      }
    });
  }
  if (disconnectBtn) disconnectBtn.addEventListener('click', disconnect);

  window.addEventListener('pagehide', flushDraftSave);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushDraftSave();
  });

  if (dateInput && !dateInput.value) dateInput.value = today();
  if (storySelect && !findFic(storySelect.value)) storySelect.value = '__new';
  if (ocTextInput && !ocTextInput.value) ocTextInput.value = OC_TEXT_TEMPLATE;
  if (teamDetailsInput && !teamDetailsInput.value) teamDetailsInput.value = TEAM_TEXT_TEMPLATE;
  if (miscTextInput && !miscTextInput.value) miscTextInput.value = MISC_TEXT_TEMPLATE;
  setType('text');
  syncStoryFields();
  setMode('post');

  syncTeamOthers();
  syncTeamMembers();
  syncTeamFormations();
  syncTeamKit();
  syncMiscOthers();

  // Restore a saved connection.
  state.token = getStored(TOKEN_KEY);
  state.user = getStored(USER_KEY);
  if (state.token) {
    showEditor();
    validateToken().then(function (result) {
      if (result.ok) {
        if (result.user && result.user !== state.user) {
          state.user = result.user;
          setStored(USER_KEY, state.user);
          if (userEl) userEl.textContent = state.user;
        }
      } else if (result.status === 401) {
        state.token = '';
        state.user = '';
        setStored(TOKEN_KEY, '');
        setStored(USER_KEY, '');
        if (editor) editor.hidden = true;
        if (gate) gate.hidden = false;
        setGateMsg('Your saved token no longer works. Paste a new token to connect again.', 'error');
      }
    });
  }
})();
