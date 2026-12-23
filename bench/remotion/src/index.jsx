import React, { useRef, useState, useCallback, useEffect } from 'react';
import { registerRoot, Composition, OffthreadVideo, staticFile, useCurrentFrame, delayRender, continueRender, cancelRender } from 'remotion';
import { createScene } from '../../web/scene.mjs';
const base = staticFile('').replace(/\/$/, '');
const GS1 = () => {
  const frame = useCurrentFrame(), canvas = useRef(null), scene = useRef(null), [ready, setReady] = useState(false), [handle] = useState(() => delayRender('scene'));
  useEffect(() => { createScene({ id: 'gs1', w: 1080, h: 1920, base, canvas: canvas.current }).then((s) => { scene.current = s; setReady(true); }).catch(cancelRender); }, []);
  const onFrame = useCallback((img) => { scene.current.draw(frame, img); scene.current.gl.finish(); continueRender(handle); }, [frame, handle]);
  return <><canvas ref={canvas} width={1080} height={1920} style={{ position: 'absolute' }} />{ready && <OffthreadVideo src={staticFile('clip_a.mp4')} onVideoFrame={onFrame} muted style={{ opacity: 0 }} />}</>;
};
registerRoot(() => <Composition id="gs1" component={GS1} width={1080} height={1920} fps={30} durationInFrames={150} />);
