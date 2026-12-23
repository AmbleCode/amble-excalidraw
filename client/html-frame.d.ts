// The installed @amble/plugin typings predate HtmlFrame (shipped in Amble 0.2.7).
// This adds the part this add-on uses; it matches app/packages/plugin/src/client/ui.ts.
import type { ForwardRefExoticComponent, RefAttributes } from "react";

declare module "@amble/plugin/client/ui" {
  export interface HtmlFrameHandle {
    postMessage(message: unknown): void;
  }
  export interface HtmlFrameProps {
    html: string;
    fill?: boolean;
    active?: boolean;
    onMessage?(message: unknown): void;
    onLoad?(): void;
  }
  export const HtmlFrame: ForwardRefExoticComponent<HtmlFrameProps & RefAttributes<HtmlFrameHandle>>;
}
