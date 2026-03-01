class Cube {
  constructor() {
    this.type = "cube";
    this.color = [1.0, 1.0, 1.0, 1.0];
    this.matrix = new Matrix4();
    this.textureNum = 0;
    this.texColorWeight = 1.0;
  }

  render() {
    const rgba = this.color;

    gl.uniform1i(u_whichTexture, this.textureNum);
    gl.uniform1f(u_texColorWeight, this.texColorWeight);

    gl.uniform4f(u_FragColor, rgba[0], rgba[1], rgba[2], rgba[3]);
    gl.uniformMatrix4fv(u_ModelMatrix, false, this.matrix.elements);

    // normals per FACE (same for all 3 verts of a triangle)
    const N_FRONT  = [0,0,-1,  0,0,-1,  0,0,-1];
    const N_BACK   = [0,0, 1,  0,0, 1,  0,0, 1];
    const N_TOP    = [0,1, 0,  0,1, 0,  0,1, 0];
    const N_BOTTOM = [0,-1,0,  0,-1,0,  0,-1,0];
    const N_RIGHT  = [1,0, 0,  1,0, 0,  1,0, 0];
    const N_LEFT   = [-1,0,0, -1,0,0, -1,0,0];

    // FRONT (z = 0)
    drawTriangle3DUVNormal([0,0,0,  1,1,0,  1,0,0], [0,0, 1,1, 1,0], N_FRONT);
    drawTriangle3DUVNormal([0,0,0,  0,1,0,  1,1,0], [0,0, 0,1, 1,1], N_FRONT);

    // BACK (z = 1)
    drawTriangle3DUVNormal([0,0,1,  1,0,1,  1,1,1], [0,0, 1,0, 1,1], N_BACK);
    drawTriangle3DUVNormal([0,0,1,  1,1,1,  0,1,1], [0,0, 1,1, 0,1], N_BACK);

    // TOP (y = 1)
    drawTriangle3DUVNormal([0,1,0,  0,1,1,  1,1,1], [0,0, 0,1, 1,1], N_TOP);
    drawTriangle3DUVNormal([0,1,0,  1,1,1,  1,1,0], [0,0, 1,1, 1,0], N_TOP);

    // BOTTOM (y = 0)
    drawTriangle3DUVNormal([0,0,0,  1,0,1,  0,0,1], [0,0, 1,1, 0,1], N_BOTTOM);
    drawTriangle3DUVNormal([0,0,0,  1,0,0,  1,0,1], [0,0, 1,0, 1,1], N_BOTTOM);

    // RIGHT (x = 1)
    drawTriangle3DUVNormal([1,0,0,  1,1,1,  1,0,1], [0,0, 1,1, 1,0], N_RIGHT);
    drawTriangle3DUVNormal([1,0,0,  1,1,0,  1,1,1], [0,0, 0,1, 1,1], N_RIGHT);

    // LEFT (x = 0)
    drawTriangle3DUVNormal([0,0,0,  0,0,1,  0,1,1], [0,0, 1,0, 1,1], N_LEFT);
    drawTriangle3DUVNormal([0,0,0,  0,1,1,  0,1,0], [0,0, 1,1, 0,1], N_LEFT);
  }
}