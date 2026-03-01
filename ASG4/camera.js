// camera.js
class Camera {
  constructor(canvas) {
    this.fov = 60;

    this.eye = new Vector3([0, 0, 0]);
    this.at = new Vector3([0, 0, -1]);
    this.up = new Vector3([0, 1, 0]);

    this.viewMatrix = new Matrix4();
    this.viewMatrix.setLookAt(
      this.eye.elements[0], this.eye.elements[1], this.eye.elements[2],
      this.at.elements[0], this.at.elements[1], this.at.elements[2],
      this.up.elements[0], this.up.elements[1], this.up.elements[2]
    );

    this.projectionMatrix = new Matrix4();
    this.projectionMatrix.setPerspective(this.fov, canvas.width / canvas.height, 0.1, 1000);

    this.yaw = -90;
    this.pitch = 0;
    this._syncYawPitchFromAt();
    this._updateAtFromYawPitch();
    this.updateView();
  }

  updateView() {
    this.viewMatrix.setLookAt(
      this.eye.elements[0], this.eye.elements[1], this.eye.elements[2],
      this.at.elements[0], this.at.elements[1], this.at.elements[2],
      this.up.elements[0], this.up.elements[1], this.up.elements[2]
    );
  }

  updateProjection(canvas) {
    this.projectionMatrix.setPerspective(this.fov, canvas.width / canvas.height, 0.1, 1000);
  }

  _syncYawPitchFromAt() {
    let f = new Vector3();
    f.set(this.at);
    f.sub(this.eye);
    f.normalize();

    let fx = f.elements[0];
    let fy = f.elements[1];
    let fz = f.elements[2];

    this.pitch = Math.asin(fy) * 180 / Math.PI;
    this.yaw = Math.atan2(fz, fx) * 180 / Math.PI;

    if (this.pitch > 89) this.pitch = 89;
    if (this.pitch < -89) this.pitch = -89;
  }

  _updateAtFromYawPitch() {
    let radYaw = this.yaw * Math.PI / 180;
    let radPitch = this.pitch * Math.PI / 180;

    let x = Math.cos(radPitch) * Math.cos(radYaw);
    let y = Math.sin(radPitch);
    let z = Math.cos(radPitch) * Math.sin(radYaw);

    this.at.set(this.eye);
    this.at.add(new Vector3([x, y, z]));
  }

  moveForward(speed = 0.1) {
    let f = new Vector3();
    f.set(this.at);
    f.sub(this.eye);
    f.normalize();
    f.mul(speed);

    this.eye.add(f);
    this.at.add(f);
    this.updateView();
  }

  moveBackwards(speed = 0.1) {
    let b = new Vector3();
    b.set(this.eye);
    b.sub(this.at);
    b.normalize();
    b.mul(speed);

    this.eye.add(b);
    this.at.add(b);
    this.updateView();
  }

  moveLeft(speed = 0.1) {
    let f = new Vector3();
    f.set(this.at);
    f.sub(this.eye);
    f.normalize();

    let s = Vector3.cross(this.up, f);
    s.normalize();
    s.mul(speed);

    this.eye.add(s);
    this.at.add(s);
    this.updateView();
  }

  moveRight(speed = 0.1) {
    let f = new Vector3();
    f.set(this.at);
    f.sub(this.eye);
    f.normalize();

    let s = Vector3.cross(f, this.up);
    s.normalize();
    s.mul(speed);

    this.eye.add(s);
    this.at.add(s);
    this.updateView();
  }

  panLeft(alpha = 5) {
    this.yaw += alpha;
    this._updateAtFromYawPitch();
    this.updateView();
  }

  panRight(alpha = 5) {
    this.yaw -= alpha;
    this._updateAtFromYawPitch();
    this.updateView();
  }

  tiltUp(alpha = 5) {
    this.pitch += alpha;
    if (this.pitch > 89) this.pitch = 89;
    this._updateAtFromYawPitch();
    this.updateView();
  }

  tiltDown(alpha = 5) {
    this.pitch -= alpha;
    if (this.pitch < -89) this.pitch = -89;
    this._updateAtFromYawPitch();
    this.updateView();
  }
}