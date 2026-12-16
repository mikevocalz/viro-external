import {test} from "node:test";
import assert from "node:assert/strict";
import {cinemaModes,cinemaLayout} from "../src/cinemaLayout.ts";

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
