/* Site settings that differ per deployment. js/core/api.js reads them; docs/backend.md says what each server must answer. */
window.COSLAB_CONFIG = {
  // Address of the render worker (server/render-worker). Empty: the AI render option is hidden
  // and renders are made on the visitor's own device.
  renderApi: '',
  // Address of the community Archive worker (server/community-worker). Empty: designs sent to the
  // Archive stay in the sender's browser only.
  archiveApi: '',
};
