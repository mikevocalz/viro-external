import {test} from "node:test";
import assert from "node:assert/strict";
import {cinemaModes,cinemaLayout,cinemaPlaybackPath} from "../src/cinemaLayout.ts";

test("visionOS requires a native host adapter and monoscopic frames", () => {
  const vision = { isVisionOS: true, isWeb: false };
  assert.equal(cinemaPlaybackPath(vision, false), "needsAdapter");
  assert.equal(cinemaPlaybackPath(vision, true), "external");
  for (const mode of ["LeftRight", "RightLeft", "TopBottom", "BottomTop"]) {
    assert.equal(cinemaPlaybackPath(vision, true, mode), "needsMono");
    assert.equal(cinemaPlaybackPath(vision, false, mode), "needsMono");
  }
});

test("mobile and browser playback retain their supported routes", () => {
  const mobile = { isVisionOS: false, isWeb: false };
  assert.equal(cinemaPlaybackPath(mobile, false), "builtin");
  assert.equal(cinemaPlaybackPath(mobile, true), "external");
  assert.equal(cinemaPlaybackPath(mobile, true, "TopBottom"), "builtin");
  assert.equal(cinemaPlaybackPath({ isVisionOS: false, isWeb: true }, true), "builtin");
});

test("immersive projection requires a panoramic source",()=>{
  assert.deepEqual(cinemaModes(false,false),["flat","theater","mini"]);
  assert.ok(cinemaModes(true,true).includes("360"));
  assert.ok(!cinemaModes(true,false).includes("curved"));
});
test("preserves aspect ratio and keeps controls below the picture",()=>{
  for (const ratio of [2,16/9,9/16,1]) for (const mode of ["flat","curved","mini","theater"]) {
    const {width,height,videoW,videoH,y,dockY}=cinemaLayout(1.85,1.2,mode,ratio);
    assert.ok(Math.abs(videoW/videoH-ratio)<1e-8);
    assert.ok(y-videoH/2>dockY+width*.069 && y+videoH/2<height/2);
    assert.ok(videoW<width);
  }
});
