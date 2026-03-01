// asg4.js


var VSHADER_SOURCE = `
precision mediump float;

attribute vec4 a_Position;
attribute vec2 a_UV;
attribute vec3 a_Normal;

varying vec2 v_UV;
varying vec3 v_WorldPos;
varying vec3 v_NormalDir;
varying vec3 v_LightDir;
varying vec3 v_ViewDir;

uniform mat4 u_ModelMatrix;
uniform mat4 u_GlobalRotateMatrix;
uniform mat4 u_ViewMatrix;
uniform mat4 u_ProjectionMatrix;

uniform vec3 u_LightPos;
uniform vec3 u_CameraPos;

void main() {

  // World position
  vec4 worldPos = u_ModelMatrix * a_Position;
  v_WorldPos = worldPos.xyz;

  // Safe normal transform (WebGL1 compatible)
  v_NormalDir = normalize(mat3(u_ModelMatrix) * a_Normal);

  // Light direction
  v_LightDir = normalize(u_LightPos - v_WorldPos);

  // View direction from camera position
  v_ViewDir = normalize(u_CameraPos - v_WorldPos);

  gl_Position =
      u_ProjectionMatrix *
      u_ViewMatrix *
      u_GlobalRotateMatrix *
      worldPos;

  v_UV = a_UV;
}
`;

var FSHADER_SOURCE = `
precision mediump float;

varying vec2 v_UV;
varying vec3 v_WorldPos;
varying vec3 v_NormalDir;
varying vec3 v_LightDir;
varying vec3 v_ViewDir;

uniform vec4 u_FragColor;
uniform sampler2D u_Sampler0;
uniform sampler2D u_Sampler1;
uniform sampler2D u_Sampler2;

uniform int u_whichTexture;
uniform int u_ShowNormals;
uniform int u_LightingOn;

uniform vec3 u_LightColor;

// Spotlight uniforms
uniform int u_SpotOn;
uniform vec3 u_SpotDirection;
uniform float u_SpotCutoff;

void main() {

  // Normal visualization
  if (u_ShowNormals == 1) {
    vec3 n = normalize(v_NormalDir);
    gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
    return;
  }

  vec4 baseColor;

  if (u_whichTexture == -2) {
    baseColor = u_FragColor;
  } else if (u_whichTexture == 0) {
    baseColor = texture2D(u_Sampler0, v_UV);
  } else if (u_whichTexture == 1) {
    baseColor = texture2D(u_Sampler1, v_UV);
  } else if (u_whichTexture == 2) {
    baseColor = texture2D(u_Sampler2, v_UV);
  } else {
    baseColor = vec4(1.0, 0.2, 0.2, 1.0);
  }

  // Lighting toggle
  if (u_LightingOn == 0) {
    gl_FragColor = baseColor;
    return;
  }

  vec3 N = normalize(v_NormalDir);
  vec3 L = normalize(v_LightDir);

  // Spotlight calculation
  float spotFactor = 1.0;

  if (u_SpotOn == 1) {
      float theta = dot(normalize(-L), normalize(u_SpotDirection));
      float epsilon = u_SpotCutoff;
      spotFactor = smoothstep(epsilon, epsilon + 0.02, theta);
  }

  // Diffuse
  float diffuse = max(dot(N, L), 0.0);

  // Specular (Blinn-Phong)
  vec3 H = normalize(L + normalize(v_ViewDir));
  float specular = pow(max(dot(N, H), 0.0), 64.0) * spotFactor;

  float ambientStrength = 0.2;

  vec3 ambient = ambientStrength * baseColor.rgb;
  vec3 diffuseColor = diffuse * baseColor.rgb * spotFactor;
  vec3 specularColor = specular * u_LightColor;

  vec3 finalColor = (ambient + diffuseColor) * u_LightColor + specularColor;

  gl_FragColor = vec4(finalColor, 1.0);
}
`;

// Global Variables
let canvas;
let gl;

let g_lightPos = [5, 8, 5];
let g_animateLight = false;
let g_lightOn = 1; 

let g_lightColor = [1.0, 1.0, 1.0];
let u_LightColor;

let g_spotOn = 1;
let g_spotDirection = [0.0, -1.0, 0.0];
let g_spotCutoff = 0.8;

let g_teapot = null;

let u_SpotOn;
let u_SpotDirection;
let u_SpotCutoff;

let a_Position;
let a_UV;

let u_FragColor;
let u_ModelMatrix;
let u_ProjectionMatrix;
let u_ViewMatrix;
let u_GlobalRotateMatrix;

let u_Sampler0;
let u_Sampler1;
let u_Sampler2;

let u_whichTexture;
let u_texColorWeight;

let g_camera;

let g_globalAngle = 0;

let g_isDragging = false;
let g_lastX = 0;
let g_lastY = 0;

let g_lastFrameTime = performance.now();
let g_frameCount = 0;
let g_fpsUpdateInterval = 0.5;
let g_fpsAccumulator = 0;

let g_time = 0;

const MAP_SIZE = 32;
const MAP_HALF = MAP_SIZE / 2;

let a_Normal;
let u_ShowNormals;
let g_showNormals = 0;

// Penguin mob
let g_penguinHealth = 10;
let g_penguinPos = { x: 5, z: 5 };
let g_penguinAlive = false;

// WOW!
let g_snowEnabled = false;
let g_rainEnabled = false;

// Snow particles
let g_snowParticles = [];
const SNOW_COUNT = 60;

// Rain particles
let g_rainParticles = [];
const RAIN_COUNT = 80;

//snow
for (let i = 0; i < SNOW_COUNT; i++) {
  g_snowParticles.push({
    x: Math.random() * MAP_SIZE - MAP_HALF,
    y: Math.random() * 20,
    z: Math.random() * MAP_SIZE - MAP_HALF,
    speed: 0.01 + Math.random() * 0.02
  });
}

//rain
for (let i = 0; i < RAIN_COUNT; i++) {
  g_rainParticles.push({
    x: Math.random() * MAP_SIZE - MAP_HALF,
    y: Math.random() * 20,
    z: Math.random() * MAP_SIZE - MAP_HALF,
    speed: 0.05 + Math.random() * 0.05
  });
}

// 32x32
let g_map = [];
for (let i = 0; i < MAP_SIZE; i++) {
  let row = [];
  for (let j = 0; j < MAP_SIZE; j++) {
    if (i === 0 || i === MAP_SIZE - 1 || j === 0 || j === MAP_SIZE - 1) row.push(1);
    else row.push(0);
  }
  g_map.push(row);
}

function setupWebGL() {
  canvas = document.getElementById("webgl");
  gl = canvas.getContext("webgl", { preserveDrawingBuffer: true });
  if (!gl) {
    console.log("Failed to get the rendering context for WebGL");
    return;
  }
  gl.enable(gl.DEPTH_TEST);

  window.canvas = canvas;
  window.gl = gl;
}

function connectVariablesToGLSL() {
  if (!initShaders(gl, VSHADER_SOURCE, FSHADER_SOURCE)) {
    console.log("Failed to initialize shaders.");
    return;
  }

  a_Position = gl.getAttribLocation(gl.program, "a_Position");
  a_UV = gl.getAttribLocation(gl.program, "a_UV");
  if (a_Position < 0 || a_UV < 0) {
    console.log("Failed to get attribute locations");
    return;
  }

  a_Normal = gl.getAttribLocation(gl.program, "a_Normal");
  if (a_Normal < 0) {
    console.log("Failed to get the storage location of a_Normal");
    return;
  }

  u_ShowNormals = gl.getUniformLocation(gl.program, "u_ShowNormals");
  if (!u_ShowNormals) {
    console.log("Failed to get the storage location of u_ShowNormals");
    return;
  }

  let u_LightPos;
  let u_LightingOn;

  u_LightPos = gl.getUniformLocation(gl.program, "u_LightPos");
  u_LightingOn = gl.getUniformLocation(gl.program, "u_LightingOn");

  if (!u_LightPos || !u_LightingOn) {
    console.log("Failed to get light uniforms");
    return;
  }

  u_LightColor = gl.getUniformLocation(gl.program, "u_LightColor");
  window.u_LightColor = u_LightColor;

  u_SpotOn = gl.getUniformLocation(gl.program, "u_SpotOn");
  u_SpotDirection = gl.getUniformLocation(gl.program, "u_SpotDirection");
  u_SpotCutoff = gl.getUniformLocation(gl.program, "u_SpotCutoff");

  window.u_SpotOn = u_SpotOn;
  window.u_SpotDirection = u_SpotDirection;
  window.u_SpotCutoff = u_SpotCutoff;



  let u_CameraPos = gl.getUniformLocation(gl.program, 'u_CameraPos');
  window.u_CameraPos = u_CameraPos;

  window.u_LightPos = u_LightPos;
  window.u_LightingOn = u_LightingOn;

  u_FragColor = gl.getUniformLocation(gl.program, "u_FragColor");
  u_ModelMatrix = gl.getUniformLocation(gl.program, "u_ModelMatrix");
  u_GlobalRotateMatrix = gl.getUniformLocation(gl.program, "u_GlobalRotateMatrix");
  u_ViewMatrix = gl.getUniformLocation(gl.program, "u_ViewMatrix");
  u_ProjectionMatrix = gl.getUniformLocation(gl.program, "u_ProjectionMatrix");

  u_Sampler0 = gl.getUniformLocation(gl.program, "u_Sampler0");
  u_Sampler1 = gl.getUniformLocation(gl.program, "u_Sampler1");
  u_Sampler2 = gl.getUniformLocation(gl.program, "u_Sampler2");

  u_whichTexture = gl.getUniformLocation(gl.program, "u_whichTexture");
  u_texColorWeight = gl.getUniformLocation(gl.program, "u_texColorWeight");

  
  window.a_Position = a_Position;
  window.a_UV = a_UV;
  window.a_Normal = a_Normal;

  window.u_FragColor = u_FragColor;
  window.u_ModelMatrix = u_ModelMatrix;
  window.u_GlobalRotateMatrix = u_GlobalRotateMatrix;
  window.u_ViewMatrix = u_ViewMatrix;
  window.u_ProjectionMatrix = u_ProjectionMatrix;

  window.u_Sampler0 = u_Sampler0;
  window.u_Sampler1 = u_Sampler1;
  window.u_Sampler2 = u_Sampler2;

  window.u_whichTexture = u_whichTexture;
  window.u_texColorWeight = u_texColorWeight;

  gl.uniform1i(u_whichTexture, -2);
  gl.uniform1f(u_texColorWeight, 1.0);


}

function addActionsForHtmlUI() {
  let g = document.getElementById("globalSlide");
  if (g) {
    g.addEventListener("input", function () {
      g_globalAngle = Number(this.value);
      renderScene();
    });
  }

  // Spawn penguin button
  let spawnBtn = document.getElementById("spawnPenguinBtn");
  if (spawnBtn) {
    spawnBtn.onclick = function() {
      spawnPenguin();
    };
  }

  //World Interesting
  let interestingBtn = document.getElementById("makeWorldInterestingBtn");
  if (interestingBtn) {
    interestingBtn.onclick = function() {
      makeWorldInteresting();
    };
  }

  // WOW!
  let snowBtn = document.getElementById("toggleSnowBtn");
  if (snowBtn) {
    snowBtn.onclick = function() {
      g_snowEnabled = !g_snowEnabled;
      if (g_snowEnabled) g_rainEnabled = false;
      this.textContent = g_snowEnabled ? "WOW!: Snow (ON)" : "WOW!: Snow (OFF)";
      let rainBtn = document.getElementById("toggleRainBtn");
      if (rainBtn) rainBtn.textContent = "WOW!: Rain (OFF)";
    };
  }

  let rainBtn = document.getElementById("toggleRainBtn");
  if (rainBtn) {
    rainBtn.onclick = function() {
      g_rainEnabled = !g_rainEnabled;
      if (g_rainEnabled) g_snowEnabled = false;
      this.textContent = g_rainEnabled ? "WOW!: Rain (ON)" : "WOW!: Rain (OFF)";
      let snowBtn = document.getElementById("toggleSnowBtn");
      if (snowBtn) snowBtn.textContent = "WOW!: Snow (OFF)";
    };
  }

  // Clear Obstacles
  let clearBtn = document.getElementById("clearObstaclesBtn");
  if (clearBtn) {
    clearBtn.onclick = function() {
      clearObstacles();
    };
  }

  let normalsBtn = document.getElementById("toggleNormalsBtn");
  if (normalsBtn) {
    normalsBtn.onclick = function() {
      g_showNormals = (g_showNormals === 0) ? 1 : 0;
      this.textContent = g_showNormals ? "Normals: ON" : "Normals: OFF";
      renderScene();
    };
  }

  let lx = document.getElementById("lightX");
  let ly = document.getElementById("lightY");
  let lz = document.getElementById("lightZ");

  if (lx) {
    lx.oninput = function() {
      g_lightPos[0] = Number(this.value);
    };
  }
  if (ly) {
    ly.oninput = function() {
      g_lightPos[1] = Number(this.value);
    };
  }
  if (lz) {
    lz.oninput = function() {
      g_lightPos[2] = Number(this.value);
    };
  }

  let lr = document.getElementById("lightR");
  let lg = document.getElementById("lightG");
  let lb = document.getElementById("lightB");

  if (lr) lr.oninput = function() { g_lightColor[0] = Number(this.value); };
  if (lg) lg.oninput = function() { g_lightColor[1] = Number(this.value); };
  if (lb) lb.oninput = function() { g_lightColor[2] = Number(this.value); };

  let lightingBtn = document.getElementById("toggleLightingBtn");
  if (lightingBtn) {
    lightingBtn.onclick = function() {
      g_lightOn = (g_lightOn === 1) ? 0 : 1;
      this.textContent = g_lightOn ? "Lighting: ON" : "Lighting: OFF";
    };
  }

  let spotBtn = document.getElementById("toggleSpotBtn");
  if (spotBtn) {
    spotBtn.onclick = function() {
      g_spotOn = (g_spotOn === 1) ? 0 : 1;
      this.textContent = g_spotOn ? "Spotlight: ON" : "Spotlight: OFF";
    };
  }

  let animLightBtn = document.getElementById("toggleAnimLightBtn");
  if (animLightBtn) {
    animLightBtn.onclick = function() {
      g_animateLight = !g_animateLight;
      this.textContent = g_animateLight ? "Animate Light: ON" : "Animate Light: OFF";
    };
  }
}

function spawnPenguin() {
  let camX = g_camera.eye.elements[0];
  let camZ = g_camera.eye.elements[2];

  let dirX = g_camera.at.elements[0] - camX;
  let dirZ = g_camera.at.elements[2] - camZ;

  let length = Math.sqrt(dirX * dirX + dirZ * dirZ);
  if (length > 0.0001) {
    dirX /= length;
    dirZ /= length;
  }

  g_penguinPos.x = camX + dirX * 5;
  g_penguinPos.z = camZ + dirZ * 5;
  g_penguinHealth = 10;
  g_penguinAlive = true;
  
  console.log("Penguin spawned at position: ", g_penguinPos);
}

function makeWorldInteresting() {
  for (let i = 0; i < 25; i++) {
    let x = Math.floor(Math.random() * (MAP_SIZE - 4)) + 2;
    let z = Math.floor(Math.random() * (MAP_SIZE - 4)) + 2;
    let height = Math.floor(Math.random() * 2) + 1;
    g_map[x][z] = height;
    if (Math.random() > 0.5) {
      let nx = x + (Math.random() > 0.5 ? 1 : -1);
      let nz = z + (Math.random() > 0.5 ? 1 : -1);
      if (nx >= 2 && nx < MAP_SIZE - 2 && nz >= 2 && nz < MAP_SIZE - 2) {
        g_map[nx][nz] = height;
      }
    }
  }
  console.log("World made interesting with random obstacles!");
}

function clearObstacles() {
  for (let i = 0; i < MAP_SIZE; i++) {
    for (let j = 0; j < MAP_SIZE; j++) {
      if (i === 0 || i === MAP_SIZE - 1 || j === 0 || j === MAP_SIZE - 1) {
        g_map[i][j] = 1;
      } else {
        g_map[i][j] = 0;
      }
    }
  }
  console.log("Obstacles cleared!");
}

function initTextures() {
  let img0 = new Image();
  img0.onload = function () { sendTextureToUnit(img0, 0, u_Sampler0); };
  img0.src = "sky.jpg";

  let img1 = new Image();
  img1.onload = function () { sendTextureToUnit(img1, 1, u_Sampler1); };
  img1.src = "grass.jpg";

  let img2 = new Image();
  img2.onload = function () { sendTextureToUnit(img2, 2, u_Sampler2); };
  img2.src = "dirt.jpg";
  return true;
}

function sendTextureToUnit(image, unit, samplerUniform) {
  let texture = gl.createTexture();
  if (!texture) {
    console.log("Failed to create the texture object");
    return false;
  }

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);

  gl.uniform1i(samplerUniform, unit);
  return true;
}

function sendTextToHTML(text, htmlID) {
  var htmlElm = document.getElementById(htmlID);
  if (!htmlElm) return;
  htmlElm.innerHTML = text;
}

function updateSnow() {
  if (!g_snowEnabled) return;

  for (let i = 0; i < g_snowParticles.length; i++) {
    let p = g_snowParticles[i];
    p.y -= p.speed;

    if (p.y < -0.5) {
      p.y = 20;
      p.x = Math.random() * MAP_SIZE - MAP_HALF;
      p.z = Math.random() * MAP_SIZE - MAP_HALF;
    }
  }
}

function updateRain() {
  if (!g_rainEnabled) return;

  for (let i = 0; i < g_rainParticles.length; i++) {
    let p = g_rainParticles[i];
    p.y -= p.speed;

    if (p.y < -0.5) {
      p.y = 20;
      p.x = Math.random() * MAP_SIZE - MAP_HALF;
      p.z = Math.random() * MAP_SIZE - MAP_HALF;
    }
  }
}

function drawSnow() {
  if (!g_snowEnabled) return;

  for (let i = 0; i < g_snowParticles.length; i++) {
    let p = g_snowParticles[i];
    let snowFlake = new Cube();
    snowFlake.color = [1.0, 1.0, 1.0, 1.0];
    snowFlake.textureNum = -2;
    snowFlake.texColorWeight = 0.0;
    snowFlake.matrix.translate(p.x, p.y, p.z);
    snowFlake.matrix.scale(0.1, 0.1, 0.1);
    snowFlake.render();
  }
}

function drawRain() {
  if (!g_rainEnabled) return;

  for (let i = 0; i < g_rainParticles.length; i++) {
    let p = g_rainParticles[i];
    let rainDrop = new Cube();
    rainDrop.color = [0.5, 0.5, 1.0, 0.8];
    rainDrop.textureNum = -2;
    rainDrop.texColorWeight = 0.0;
    rainDrop.matrix.translate(p.x, p.y, p.z);
    rainDrop.matrix.scale(0.05, 0.3, 0.05);
    rainDrop.render();
  }
}

function updatePenguinAI() {
  if (!g_penguinAlive) return;

  let camX = g_camera.eye.elements[0];
  let camZ = g_camera.eye.elements[2];

  let dx = camX - g_penguinPos.x;
  let dz = camZ - g_penguinPos.z;
  
  let distance = Math.sqrt(dx * dx + dz * dz);
  
  if (distance > 1.5) {
    dx /= distance;
    dz /= distance;
    
    g_penguinPos.x += dx * 0.008;
    g_penguinPos.z += dz * 0.008;
  }
}

function drawPenguin() {
  if (!g_penguinAlive) return;

  var body = new Cube();
  body.color = [1.0, 1.0, 1.0, 1.0];
  body.textureNum = -2;
  body.texColorWeight = 0.0;
  body.matrix.translate(g_penguinPos.x - 0.15, -0.1, g_penguinPos.z - 0.1);
  body.matrix.scale(0.3, 0.4, 0.25);
  body.render();

  var belly = new Cube();
  belly.color = [0.0, 0.3, 0.8, 1.0];
  belly.textureNum = -2;
  belly.texColorWeight = 0.0;
  belly.matrix.translate(g_penguinPos.x - 0.3, -0.3, g_penguinPos.z - 0.1);
  belly.matrix.scale(0.6, 0.7, 0.2);
  belly.render();

  var reye = new Cube();
  reye.color = [0.0, 0.0, 0.0, 1.0];
  reye.textureNum = -2;
  reye.texColorWeight = 0.0;
  reye.matrix.translate(g_penguinPos.x + 0.05, 0.65, g_penguinPos.z - 0.1);
  reye.matrix.scale(0.07, 0.07, 0.1);
  reye.render();

  var leye = new Cube();
  leye.color = [0.0, 0.0, 0.0, 1.0];
  leye.textureNum = -2;
  leye.texColorWeight = 0.0;
  leye.matrix.translate(g_penguinPos.x - 0.12, 0.65, g_penguinPos.z - 0.1);
  leye.matrix.scale(0.07, 0.07, 0.1);
  leye.render();

  var head = new Cube();
  head.color = [0.0, 0.3, 0.8, 1.0];
  head.textureNum = -2;
  head.texColorWeight = 0.0;
  head.matrix.translate(g_penguinPos.x - 0.15, 0.5, g_penguinPos.z - 0.1);
  head.matrix.scale(0.3, 0.3, 0.15);
  head.render();

  var rarm = new Cube();
  rarm.color = [0.0, 0.3, 0.8, 1.0];
  rarm.textureNum = -2;
  rarm.texColorWeight = 0.0;
  rarm.matrix.translate(g_penguinPos.x + 0.15, 0.1, g_penguinPos.z - 0.1);
  rarm.matrix.scale(0.2, 0.3, 0.1);
  rarm.render();

  var larm = new Cube();
  larm.color = [0.0, 0.3, 0.8, 1.0];
  larm.textureNum = -2;
  larm.texColorWeight = 0.0;
  larm.matrix.translate(g_penguinPos.x - 0.35, 0.1, g_penguinPos.z - 0.1);
  larm.matrix.scale(0.2, 0.3, 0.1);
  larm.render();

  var rleg = new Cube();
  rleg.color = [0.0, 0.3, 0.8, 1.0];
  rleg.textureNum = -2;
  rleg.texColorWeight = 0.0;
  rleg.matrix.translate(g_penguinPos.x + 0.05, -0.6, g_penguinPos.z - 0.1);
  rleg.matrix.scale(0.15, 0.25, 0.1);
  rleg.render();

  var lleg = new Cube();
  lleg.color = [0.0, 0.3, 0.8, 1.0];
  lleg.textureNum = -2;
  lleg.texColorWeight = 0.0;
  lleg.matrix.translate(g_penguinPos.x - 0.2, -0.6, g_penguinPos.z - 0.1);
  lleg.matrix.scale(0.15, 0.25, 0.1);
  lleg.render();

  var rfoot = new Cube();
  rfoot.color = [1.0, 0.5, 0.0, 1.0];
  rfoot.textureNum = -2;
  rfoot.texColorWeight = 0.0;
  rfoot.matrix.translate(g_penguinPos.x + 0.05, -0.85, g_penguinPos.z - 0.1);
  rfoot.matrix.scale(0.2, 0.05, 0.15);
  rfoot.render();

  var lfoot = new Cube();
  lfoot.color = [1.0, 0.5, 0.0, 1.0];
  lfoot.textureNum = -2;
  lfoot.texColorWeight = 0.0;
  lfoot.matrix.translate(g_penguinPos.x - 0.2, -0.85, g_penguinPos.z - 0.1);
  lfoot.matrix.scale(0.2, 0.05, 0.15);
  lfoot.render();
}

function attackPenguin() {
  if (!g_penguinAlive) {
    console.log("No penguin to attack! Click 'Spawn Penguin' button first.");
    return;
  }

  let camX = g_camera.eye.elements[0];
  let camZ = g_camera.eye.elements[2];

  let dx = g_penguinPos.x - camX;
  let dz = g_penguinPos.z - camZ;
  let distance = Math.sqrt(dx * dx + dz * dz);

  if (distance < 3.0) {
    g_penguinHealth--;
    console.log("Hit! Penguin health: " + g_penguinHealth);
    
    if (g_penguinHealth <= 0) {
      g_penguinAlive = false;
      console.log("Penguin defeated!");
    }
  } else {
    console.log("Too far to attack! Distance: " + distance.toFixed(2));
  }
}

function renderScene() {
  var startTime = performance.now();

  gl.uniform1i(u_ShowNormals, g_showNormals); 

  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  gl.uniformMatrix4fv(u_ProjectionMatrix, false, g_camera.projectionMatrix.elements);
  gl.uniformMatrix4fv(u_ViewMatrix, false, g_camera.viewMatrix.elements);

  var globalRotMat = new Matrix4();
  globalRotMat.setIdentity();
  globalRotMat.rotate(g_globalAngle, 0, 1, 0);
  gl.uniformMatrix4fv(u_GlobalRotateMatrix, false, globalRotMat.elements);

  gl.uniform3f(u_LightPos, g_lightPos[0], g_lightPos[1], g_lightPos[2]);
  gl.uniform1i(u_LightingOn, g_lightOn);
  gl.uniform3f(u_LightColor, g_lightColor[0], g_lightColor[1], g_lightColor[2]);

  // Spotlight direction = where camera is looking (updated each frame before draws)
  g_spotDirection = [
    g_camera.at.elements[0] - g_camera.eye.elements[0],
    g_camera.at.elements[1] - g_camera.eye.elements[1],
    g_camera.at.elements[2] - g_camera.eye.elements[2]
  ];
  gl.uniform1i(u_SpotOn, g_spotOn);
  gl.uniform3f(u_SpotDirection, g_spotDirection[0], g_spotDirection[1], g_spotDirection[2]);
  gl.uniform1f(u_SpotCutoff, g_spotCutoff);

  // Camera position for specular
  gl.uniform3f(u_CameraPos, g_camera.eye.elements[0], g_camera.eye.elements[1], g_camera.eye.elements[2]);

  // Ground
  var ground = new Cube();
  ground.color = [1.0, 1.0, 1.0, 1.0];
  ground.textureNum = 1;
  ground.texColorWeight = 1.0;
  ground.matrix.translate(0, -0.5, 0);
  ground.matrix.scale(MAP_SIZE, 0.01, MAP_SIZE);
  ground.matrix.translate(-0.5, 0, -0.5);
  ground.render();

  var sphere = new Sphere(0.8, 16, 16);
  sphere.matrix.translate(0, 1, 0);
  sphere.color = [1.0, 0.3, 0.3, 1.0];
  sphere.matrix.translate(0, -0.4, 0);
  sphere.render();

  // Skybox
  var sky = new Cube();
  sky.color = [1.0, 1.0, 1.0, 1.0];
  sky.textureNum = 0;
  sky.texColorWeight = 1.0;
  sky.matrix.scale(80, 80, 80);
  sky.matrix.translate(-0.5, -0.5, -0.5);
  sky.render();

  var lightCube = new Cube();
  lightCube.color = [1, 1, 0, 1];
  lightCube.textureNum = -2;
  lightCube.matrix.translate(
    g_lightPos[0],
    g_lightPos[1],
    g_lightPos[2]
  );
  lightCube.matrix.scale(0.5, 0.5, 0.5);
  lightCube.render();

  drawWallsFromMap();
  drawPenguin();
  drawSnow();
  drawRain();

  var duration = performance.now() - startTime;
  sendTextToHTML("numdot: " + duration.toFixed(2) + " ms", "numdot");

  if (g_teapot) {
    g_teapot.color = [1.0, 0.5, 0.0, 1.0];  // bright orange, hard to miss
    g_teapot.matrix.setIdentity();
    g_teapot.matrix.translate(5, 0, -5);     // to the right and in front
    g_teapot.matrix.scale(0.8, 0.8, 0.8);
    g_teapot.render();
  }
}

function tick() {
  let currentTime = performance.now();
  let deltaTime = (currentTime - g_lastFrameTime) / 1000.0;
  g_lastFrameTime = currentTime;

  g_frameCount++;
  g_fpsAccumulator += deltaTime;

  if (g_fpsAccumulator >= g_fpsUpdateInterval) {
    let fps = g_frameCount / g_fpsAccumulator;
    let fpsElm = document.getElementById("fps");
    if (fpsElm) fpsElm.textContent = "fps: " + Math.round(fps);
    g_frameCount = 0;
    g_fpsAccumulator = 0;
  }

  g_time = currentTime / 1000.0;

  if (g_animateLight) {
    g_lightPos[0] = 8 * Math.cos(g_time);
    g_lightPos[2] = 8 * Math.sin(g_time);
    g_lightPos[1] = 8;
  }
  
  updateSnow();
  updateRain();
  updatePenguinAI();
  
  renderScene();
  requestAnimationFrame(tick);
}

function addMouseRotate() {
  canvas.onmousedown = function (ev) {
    g_isDragging = true;
    g_lastX = ev.clientX;
    g_lastY = ev.clientY;
  };
  canvas.onmouseup = function () { g_isDragging = false; };
  canvas.onmouseleave = function () { g_isDragging = false; };

  canvas.onmousemove = function (ev) {
    if (!g_isDragging) return;

    const dx = ev.clientX - g_lastX;
    const dy = ev.clientY - g_lastY;
    g_lastX = ev.clientX;
    g_lastY = ev.clientY;

    const speed = 0.3;

    if (dx > 0) g_camera.panRight(dx * speed);
    else g_camera.panLeft(-dx * speed);

    if (g_camera.tiltUp && g_camera.tiltDown) {
      if (dy > 0) g_camera.tiltDown(dy * speed);
      else g_camera.tiltUp(-dy * speed);
    }

    renderScene();
  };
}

function addKeyboardControls() {
  document.onkeydown = function (ev) {
    switch (ev.key) {
      case "w": g_camera.moveForward(); break;
      case "s": g_camera.moveBackwards(); break;
      case "a": g_camera.moveLeft(); break;
      case "d": g_camera.moveRight(); break;
      case "e": g_camera.panLeft(); break;
      case "q": g_camera.panRight(); break;
      case "h": attackPenguin(); break;
      case "f": addBlock(); break;
      case "g": removeBlock(); break;
    }
    renderScene();
  };
}

function drawWallsFromMap() {
  let camX = g_camera ? g_camera.eye.elements[0] : 0;
  let camZ = g_camera ? g_camera.eye.elements[2] : 0;
  const DRAW_DIST = 20; // only draw cubes within this distance

  for (let x = 0; x < MAP_SIZE; x++) {
    for (let z = 0; z < MAP_SIZE; z++) {
      let h = g_map[x][z];
      if (h === 0) continue;

      // Skip cubes too far from camera
      let dx = (x - MAP_HALF) - camX;
      let dz = (z - MAP_HALF) - camZ;
      if (dx*dx + dz*dz > DRAW_DIST*DRAW_DIST) continue;

      for (let y = 0; y < h; y++) {
        let w = new Cube();
        w.color = [1.0, 1.0, 1.0, 1.0];
        w.textureNum = 2;
        w.texColorWeight = 1.0;
        w.matrix.translate(x - MAP_HALF, y, z - MAP_HALF);
        w.render();
      }
    }
  }
}

function getBlockInFront() {
  let camX = g_camera.eye.elements[0];
  let camZ = g_camera.eye.elements[2];

  let dirX = g_camera.at.elements[0] - camX;
  let dirZ = g_camera.at.elements[2] - camZ;

  let length = Math.sqrt(dirX * dirX + dirZ * dirZ);
  if (length < 0.0001) return { x: -1, z: -1 };

  dirX /= length;
  dirZ /= length;

  let worldX = camX + dirX * 1.2;
  let worldZ = camZ + dirZ * 1.2;

  let mapX = Math.floor(worldX + MAP_HALF);
  let mapZ = Math.floor(worldZ + MAP_HALF);

  return { x: mapX, z: mapZ };
}

function addBlock() {
  let { x, z } = getBlockInFront();
  if (x >= 0 && x < MAP_SIZE && z >= 0 && z < MAP_SIZE) {
    if (g_map[x][z] < 4) g_map[x][z] += 1;
  }
}

function removeBlock() {
  let { x, z } = getBlockInFront();
  if (x >= 0 && x < MAP_SIZE && z >= 0 && z < MAP_SIZE) {
    if (g_map[x][z] > 0) g_map[x][z] -= 1;
  }
}

function main() {
  setupWebGL();
  connectVariablesToGLSL();

  g_camera = new Camera(canvas);

  addActionsForHtmlUI();
  addKeyboardControls();
  addMouseRotate();
  initTextures();
  g_teapot = new Model("teapot.obj");

  gl.clearColor(0.0, 0.0, 0.0, 1.0);

  renderScene();
  tick();
}

main();