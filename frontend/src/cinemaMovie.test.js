import test from "node:test";
import assert from "node:assert/strict";
import {normalizeMovieSource} from "./cinemaMovie.js";

test("share links and iframe markup resolve to the same single-film YouTube embed",()=>{
  const expected={url:"https://www.youtube-nocookie.com/embed/abcdefghijk",kind:"embed"};
  for(const input of [
    "https://youtu.be/abcdefghijk","https://www.youtube.com/watch?v=abcdefghijk&t=30",
    '<iframe allowfullscreen src="https://www.youtube.com/embed/abcdefghijk?si=test&amp;x=1"></iframe>'
  ])assert.deepEqual(normalizeMovieSource(input),expected);
});

test("private Vimeo hash survives normalization and native movie paths remain usable",()=>{
  const expected={url:"https://player.vimeo.com/video/123456?h=abcdef",kind:"embed"};
  assert.deepEqual(normalizeMovieSource("https://vimeo.com/123456/abcdef"),expected);
  assert.deepEqual(normalizeMovieSource(expected.url),expected);
  assert.deepEqual(normalizeMovieSource("/movies/short.webm"),{url:"/movies/short.webm",kind:"video"});
});

test("rejects unsupported frames and invalid projection sources",()=>{
  for(const input of ['<iframe src="https://other.invalid/embed/123"></iframe>',"//other.invalid/movie",
    "https://user:pass@media.invalid/video","javascript:void(0)","https://www.youtube.com/playlist?list=zz",
    '<iframe srcdoc="<b>Hello</b>"></iframe>'])assert.throws(()=>normalizeMovieSource(input));
});
