// The site-content editor's live preview: it loads real pages with ?phx_preview=<token>, and the
// proxy hands the token to the message loader as a request header, so that one render uses the
// admin's unsaved draft. Visitors never send the parameter, so they always get the published copy.

export const PREVIEW_PARAM = "phx_preview";
export const PREVIEW_HEADER = "x-phx-preview";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isPreviewToken = (value: string | null | undefined): value is string => !!value && UUID.test(value);
