import {Group} from "three";

// Three skips hidden objects during draw submission, but normally still visits
// every descendant during the scene matrix pass. Keep explicit world queries
// (including Rapier setup) intact and refresh the whole branch on re-entry.
export class RenderBranch extends Group {
  updateMatrixWorld(force){
    if(!this.visible && this.initialized){
      this.skipped=true;
      return;
    }
    super.updateMatrixWorld(force||this.skipped);
    this.initialized=true;
    this.skipped=false;
  }
}
