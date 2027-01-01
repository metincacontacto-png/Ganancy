// GET /.well-known/oauth-protected-resource/mcp (RFC 9728 path-scoped discovery)
import { onRequestGet as baseGet, onRequestOptions as baseOptions } from "../oauth-protected-resource.js";

export const onRequestOptions = baseOptions;
export const onRequestGet = baseGet;
