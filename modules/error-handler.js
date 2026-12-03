/* Central error codes and human-readable messages. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  SS.CODES = {
    NOT_LOGGED_IN: 'You are not logged in to Instagram. Log in, then try again.',
    NOT_SAVED_PAGE: 'Open your Instagram saved posts page first.',
    NO_POSTS: 'No saved posts were detected on this page.',
    NOTHING_SELECTED: 'No posts are selected (or all selected posts were already processed).',
    ALREADY_RUNNING: 'A run is already in progress.',
    OTHER_TAB_ACTIVE: 'SaveSweep is already running in another tab.',
    CONTROL_NOT_FOUND: 'The Unsave control could not be found for this post.',
    WRONG_POST: 'Could not confirm which post was open, so no action was taken.',
    POST_GONE: 'The post is no longer on the page.',
    NO_CHANGE: 'The post stayed saved after clicking Unsave.',
    UNVERIFIED: 'Removal could not be verified.',
    CLOSE_FAILED: 'Could not return to the saved posts grid, so processing was stopped.',
    NETWORK: 'Network connection lost. Processing was stopped.',
    RESTRICTED: 'Instagram showed a restriction or verification screen. Automation was stopped.',
    INTERRUPTED: 'Processing was interrupted by a page reload, tab closure or browser restart.',
    NOT_ON_INSTAGRAM: 'Open instagram.com in the active tab first.',
    NO_CONTENT: 'SaveSweep is not active on this tab. Reload the Instagram tab and try again.'
  };
  SS.describe = (code, detail) => (SS.CODES[code] || String(code)) + (detail ? ` ${detail}` : '');
})(globalThis);
