import React from 'react';
import { Composition } from 'remotion';
import { FlyerComposition } from './FlyerComposition';
import { flyerConfig } from './flyer.config';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="FlyerVideo"
      component={FlyerComposition}
      durationInFrames={Math.round(flyerConfig.durationInSeconds * flyerConfig.fps)}
      fps={flyerConfig.fps}
      width={flyerConfig.width}
      height={flyerConfig.height}
      defaultProps={{ config: flyerConfig }}
    />
  );
};
