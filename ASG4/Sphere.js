class Sphere {
  constructor(radius = 1.0, latBands = 20, longBands = 20) {
    this.type = "sphere";
    this.radius = radius;
    this.latBands = latBands;
    this.longBands = longBands;
    this.color = [1, 1, 1, 1];
    this.matrix = new Matrix4();
    this.textureNum = -2;
    this.texColorWeight = 0.0;
  }

  render() {
    gl.uniform1i(u_whichTexture, this.textureNum);
    gl.uniform1f(u_texColorWeight, this.texColorWeight);
    gl.uniform4f(u_FragColor, ...this.color);
    gl.uniformMatrix4fv(u_ModelMatrix, false, this.matrix.elements);

    for (let lat = 0; lat < this.latBands; lat++) {
      let theta1 = lat * Math.PI / this.latBands;
      let theta2 = (lat + 1) * Math.PI / this.latBands;

      for (let lon = 0; lon < this.longBands; lon++) {
        let phi1 = lon * 2 * Math.PI / this.longBands;
        let phi2 = (lon + 1) * 2 * Math.PI / this.longBands;

        // 4 points of quad
        let p1 = this.getVertex(theta1, phi1);
        let p2 = this.getVertex(theta2, phi1);
        let p3 = this.getVertex(theta2, phi2);
        let p4 = this.getVertex(theta1, phi2);

        // Triangle 1
        drawTriangle3DUVNormal(
          [...p1.pos, ...p2.pos, ...p4.pos],
          [0,0, 0,1, 1,0],
          [...p1.normal, ...p2.normal, ...p4.normal]
        );

        // Triangle 2
        drawTriangle3DUVNormal(
          [...p2.pos, ...p3.pos, ...p4.pos],
          [0,1, 1,1, 1,0],
          [...p2.normal, ...p3.normal, ...p4.normal]
        );
      }
    }
  }

  getVertex(theta, phi) {
    let x = this.radius * Math.sin(theta) * Math.cos(phi);
    let y = this.radius * Math.cos(theta);
    let z = this.radius * Math.sin(theta) * Math.sin(phi);

    // IMPORTANT:
    // For a sphere centered at origin:
    // normal = normalized position
    let nx = x / this.radius;
    let ny = y / this.radius;
    let nz = z / this.radius;

    return {
      pos: [x, y, z],
      normal: [nx, ny, nz]
    };
  }
}