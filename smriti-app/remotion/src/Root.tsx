import React from "react";
import { Composition } from "remotion";
import { SmritiShowcase, TOTAL_FRAMES } from "./SmritiShowcase";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="SmritiShowcase"
      component={SmritiShowcase}
      durationInFrames={TOTAL_FRAMES}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};
