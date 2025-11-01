// Minimal panel for phone: only Velocity and Forces toggles
export class MinPanel{
  constructor(){
    this.chkForces = document.getElementById('minShowForces');
    this.chkVel = document.getElementById('minShowVel');
  }
  get options(){
    return { showForces: !!this.chkForces?.checked, showVel: !!this.chkVel?.checked };
  }
}