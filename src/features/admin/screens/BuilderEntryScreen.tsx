import { useEffect, useState } from "react";

import { waitForBuilderRead } from "../api/waitForBuilderRead";
import { BuilderAccessLoader } from "../components/BuilderAccessLoader";
import type { DivinityBranchBuilderScreenProps } from "./DivinityBranchBuilderScreen";
import { loadBuilderEditor } from "./loadBuilderEditor";

type EditorModule = Awaited<ReturnType<typeof loadBuilderEditor>>;

/** Leave editor-only code out of the public web entry and static HTML. */
export function BuilderEntryScreen(props: DivinityBranchBuilderScreenProps) {
  const [editor, setEditor] = useState<EditorModule | "failed" | null>(null);

  useEffect(() => {
    let active = true;
    void waitForBuilderRead(loadBuilderEditor(), 15_000).then(
      (module) => { if (active) setEditor(module); },
      () => { if (active) setEditor("failed"); },
    );
    return () => { active = false; };
  }, []);

  // The route boundary remounts this entry on Retry.
  if (editor === "failed") throw new Error("Builder module unavailable");
  if (!editor) return <BuilderAccessLoader />;
  return <editor.DivinityBranchBuilderScreen {...props} />;
}
