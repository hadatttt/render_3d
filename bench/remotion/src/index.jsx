import React, { useRef, useState, useLayoutEffect, useEffect } from 'react';
import { registerRoot, Composition, staticFile, useCurrentFrame, delayRender, continueRender, cancelRender } from 'remotion';
import { useOffthreadVideoTexture } from '@remotion/three';
import { createScene } from '../../web/scene.mjs';
const base = staticFile('').replace(/\/$/, '');
const GS1 = () => {
  const frame = useCurrentFrame(), canvas = useRef(null), last = useRef(null), pending = useRef(null), [scene, setScene] = useState(null);
  const texture = useOffthreadVideoTexture({ src: staticFile('clip_a.mp4') });
  useEffect(() => { createScene({ id: 'gs1', w: 1080, h: 1920, base, canvas: canvas.current }).then(setScene).catch(cancelRender); }, []);
  useLayoutEffect(() => { const h = delayRender('vẽ khung ' + frame, { timeoutInMilliseconds: 120000 }); pending.current = h; return () => continueRender(h); }, [frame]);
  // Mỗi khung có một texture mới; texture cũ của khung trước thì bỏ qua để không vẽ hai lần.
  useLayoutEffect(() => {
    if (!scene || !texture || texture === last.current) return;
    last.current = texture; scene.draw(frame, texture.image); scene.gl.finish(); continueRender(pending.current);
  }, [scene, texture, frame]);
  return <canvas ref={canvas} width={1080} height={1920} style={{ position: 'absolute' }} />;
};
registerRoot(() => <Composition id="gs1" component={GS1} width={1080} height={1920} fps={30} durationInFrames={150} />);
