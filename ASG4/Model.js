class Model {
    constructor(filePath) {
        this.filePath = filePath;
        this.color = [1.0, 1.0, 1.0, 1.0];
        this.matrix = new Matrix4();
        this.isFullyLoaded = false;
        this.vertexBuffer = null;
        this.normalBuffer = null;
        this.vertexCount = 0;

        this.getFileContent();
    }

    parseModel(fileContent) {
        const lines = fileContent.split("\n");
        const allVertices = [];
        const allNormals = [];
        const unpackedVerts = [];
        const unpackedNormals = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            const tokens = line.split(/\s+/);

            if (tokens[0] === "v") {
                allVertices.push(parseFloat(tokens[1]), parseFloat(tokens[2]), parseFloat(tokens[3]));
            } else if (tokens[0] === "vn") {
                allNormals.push(parseFloat(tokens[1]), parseFloat(tokens[2]), parseFloat(tokens[3]));
            } else if (tokens[0] === "f") {
                const faceTokens = tokens.slice(1);
                for (let t = 1; t < faceTokens.length - 1; t++) {
                    for (const face of [faceTokens[0], faceTokens[t], faceTokens[t + 1]]) {
                        const indices = face.split("//");
                        const vi = (parseInt(indices[0]) - 1) * 3;
                        const ni = (parseInt(indices[1]) - 1) * 3;
                        unpackedVerts.push(allVertices[vi], allVertices[vi+1], allVertices[vi+2]);
                        unpackedNormals.push(allNormals[ni], allNormals[ni+1], allNormals[ni+2]);
                    }
                }
            }
        }

        const vertices = new Float32Array(unpackedVerts);
        const normals  = new Float32Array(unpackedNormals);
        this.vertexCount = vertices.length / 3;

        this.vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        this.normalBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);

        this.isFullyLoaded = true;
        console.log("Model loaded:", this.filePath, "| Triangles:", this.vertexCount / 3);
    }

    render() {
        if (!this.isFullyLoaded) return;

        gl.uniform1i(u_whichTexture, -2);
        gl.uniform1f(u_texColorWeight, 0.0);
        gl.uniform4f(u_FragColor, this.color[0], this.color[1], this.color[2], this.color[3]);
        gl.uniformMatrix4fv(u_ModelMatrix, false, this.matrix.elements);

        gl.disableVertexAttribArray(a_UV);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(a_Position);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.vertexAttribPointer(a_Normal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(a_Normal);

        gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);

        gl.enableVertexAttribArray(a_UV);
    }

    async getFileContent() {
        try {
            const response = await fetch(this.filePath);
            if (!response.ok) throw new Error(`Could not load "${this.filePath}"`);
            const text = await response.text();
            this.parseModel(text);
        } catch (e) {
            console.error("Model load error:", e);
        }
    }
}