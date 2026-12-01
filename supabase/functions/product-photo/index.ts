import {createPhotoHandler} from './handler.mjs';

Deno.serve(createPhotoHandler(Deno.env,fetch));
