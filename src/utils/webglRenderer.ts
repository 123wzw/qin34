export interface LayerTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface VideoLayer {
  id: string;
  textureId?: string;
  transform: LayerTransform;
  zIndex: number;
  width?: number;
  height?: number;
}

interface CachedTexture {
  texture: WebGLTexture;
  width: number;
  height: number;
  lastUsed: number;
}

export class WebGLRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private positionBuffer: WebGLBuffer;
  private texCoordBuffer: WebGLBuffer;
  private textureCache: Map<string, CachedTexture> = new Map();
  private maxCacheSize: number;
  private canvasWidth: number;
  private canvasHeight: number;

  private aPositionLoc: number;
  private aTexCoordLoc: number;
  private uTextureLoc: WebGLUniformLocation | null;
  private uTranslateLoc: WebGLUniformLocation | null;
  private uScaleLoc: WebGLUniformLocation | null;
  private uRotationLoc: WebGLUniformLocation | null;
  private uResolutionLoc: WebGLUniformLocation | null;
  private uOpacityLoc: WebGLUniformLocation | null;
  private uHasTextureLoc: WebGLUniformLocation | null;
  private uAspectLoc: WebGLUniformLocation | null;

  private vertexShaderSource = `#version 300 es
    in vec2 a_position;
    in vec2 a_texCoord;
    
    uniform vec2 u_resolution;
    uniform vec2 u_translate;
    uniform float u_scale;
    uniform float u_rotation;
    uniform float u_aspect;
    
    out vec2 v_texCoord;
    
    void main() {
      vec2 pos = a_position;
      
      pos.x *= u_aspect;
      
      float cosR = cos(u_rotation);
      float sinR = sin(u_rotation);
      vec2 rotated = vec2(
        pos.x * cosR - pos.y * sinR,
        pos.x * sinR + pos.y * cosR
      );
      pos = rotated;
      
      pos *= u_scale;
      
      vec2 translate = u_translate / u_resolution * 2.0;
      pos += translate;
      pos.y = -pos.y;
      
      gl_Position = vec4(pos, 0.0, 1.0);
      v_texCoord = a_texCoord;
    }
  `;

  private fragmentShaderSource = `#version 300 es
    precision highp float;
    
    in vec2 v_texCoord;
    out vec4 outColor;
    
    uniform sampler2D u_texture;
    uniform float u_opacity;
    uniform int u_hasTexture;
    
    void main() {
      vec4 color = vec4(0.0, 0.0, 0.0, 0.0);
      
      if (u_hasTexture == 1) {
        color = texture(u_texture, v_texCoord);
      }
      
      color.a *= u_opacity;
      outColor = color;
    }
  `;

  constructor(canvas: HTMLCanvasElement, maxCacheSize: number = 60) {
    const gl = canvas.getContext('webgl2', {
      premultipliedAlpha: true,
      antialias: true,
    });
    if (!gl) {
      throw new Error('WebGL2 not supported');
    }
    this.gl = gl;
    this.canvasWidth = canvas.width;
    this.canvasHeight = canvas.height;
    this.maxCacheSize = maxCacheSize;

    this.program = this.createProgram();
    this.positionBuffer = this.createBuffer(new Float32Array([
      -1, -1,  1, -1, -1,  1,
      -1,  1,  1, -1,  1,  1,
    ]));
    this.texCoordBuffer = this.createBuffer(new Float32Array([
      0, 1,  1, 1,  0, 0,
      0, 0,  1, 1,  1, 0,
    ]));

    this.gl.useProgram(this.program);
    this.aPositionLoc = this.gl.getAttribLocation(this.program, 'a_position');
    this.aTexCoordLoc = this.gl.getAttribLocation(this.program, 'a_texCoord');
    this.uTextureLoc = this.gl.getUniformLocation(this.program, 'u_texture');
    this.uTranslateLoc = this.gl.getUniformLocation(this.program, 'u_translate');
    this.uScaleLoc = this.gl.getUniformLocation(this.program, 'u_scale');
    this.uRotationLoc = this.gl.getUniformLocation(this.program, 'u_rotation');
    this.uResolutionLoc = this.gl.getUniformLocation(this.program, 'u_resolution');
    this.uOpacityLoc = this.gl.getUniformLocation(this.program, 'u_opacity');
    this.uHasTextureLoc = this.gl.getUniformLocation(this.program, 'u_hasTexture');
    this.uAspectLoc = this.gl.getUniformLocation(this.program, 'u_aspect');

    this.gl.enable(this.gl.BLEND);
    this.gl.blendFunc(this.gl.ONE, this.gl.ONE_MINUS_SRC_ALPHA);
  }

  private createShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type)!;
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      throw new Error('Shader compile error: ' + this.gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  private createProgram(): WebGLProgram {
    const vs = this.createShader(this.gl.VERTEX_SHADER, this.vertexShaderSource);
    const fs = this.createShader(this.gl.FRAGMENT_SHADER, this.fragmentShaderSource);
    const program = this.gl.createProgram()!;
    this.gl.attachShader(program, vs);
    this.gl.attachShader(program, fs);
    this.gl.linkProgram(program);
    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + this.gl.getProgramInfoLog(program));
    }
    return program;
  }

  private createBuffer(data: Float32Array): WebGLBuffer {
    const buffer = this.gl.createBuffer()!;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
    return buffer;
  }

  private bindAttributes(): void {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.positionBuffer);
    this.gl.enableVertexAttribArray(this.aPositionLoc);
    this.gl.vertexAttribPointer(this.aPositionLoc, 2, this.gl.FLOAT, false, 0, 0);

    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.texCoordBuffer);
    this.gl.enableVertexAttribArray(this.aTexCoordLoc);
    this.gl.vertexAttribPointer(this.aTexCoordLoc, 2, this.gl.FLOAT, false, 0, 0);
  }

  public getTextureInfo(textureId: string): { width: number; height: number } | null {
    const cached = this.textureCache.get(textureId);
    if (cached) {
      cached.lastUsed = Date.now();
      return { width: cached.width, height: cached.height };
    }
    return null;
  }

  public hasTexture(textureId: string): boolean {
    return this.textureCache.has(textureId);
  }

  private createTextureInternal(textureId: string, width: number, height: number): WebGLTexture {
    if (this.textureCache.size >= this.maxCacheSize) {
      this.evictOldestTextures(Math.floor(this.maxCacheSize * 0.25));
    }

    const texture = this.gl.createTexture()!;
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);

    this.textureCache.set(textureId, {
      texture,
      width,
      height,
      lastUsed: Date.now(),
    });

    return texture;
  }

  public updateTextureFromImageData(textureId: string, imageData: ImageData): void {
    let texture: WebGLTexture;
    const cached = this.textureCache.get(textureId);
    
    if (cached) {
      texture = cached.texture;
      cached.lastUsed = Date.now();
      if (cached.width !== imageData.width || cached.height !== imageData.height) {
        cached.width = imageData.width;
        cached.height = imageData.height;
      }
    } else {
      texture = this.createTextureInternal(textureId, imageData.width, imageData.height);
    }
    
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      imageData
    );
  }

  public updateTextureFromVideo(textureId: string, video: HTMLVideoElement): boolean {
    const width = video.videoWidth;
    const height = video.videoHeight;
    
    if (width === 0 || height === 0) return false;

    let texture: WebGLTexture;
    const cached = this.textureCache.get(textureId);
    
    if (cached) {
      texture = cached.texture;
      cached.lastUsed = Date.now();
      if (cached.width !== width || cached.height !== height) {
        cached.width = width;
        cached.height = height;
      }
    } else {
      texture = this.createTextureInternal(textureId, width, height);
    }
    
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      video
    );
    
    return true;
  }

  public deleteTexture(textureId: string): void {
    const cached = this.textureCache.get(textureId);
    if (cached) {
      this.gl.deleteTexture(cached.texture);
      this.textureCache.delete(textureId);
    }
  }

  private evictOldestTextures(count: number): void {
    const entries = Array.from(this.textureCache.entries());
    entries.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    
    const removeCount = Math.min(count, entries.length);
    for (let i = 0; i < removeCount; i++) {
      const [id, cached] = entries[i];
      this.gl.deleteTexture(cached.texture);
      this.textureCache.delete(id);
    }
  }

  private drawLayer(layer: VideoLayer, textureUnit: number): void {
    let aspect = 1.0;
    const texInfo = layer.textureId ? this.getTextureInfo(layer.textureId) : null;
    
    if (texInfo && texInfo.height > 0) {
      aspect = texInfo.width / texInfo.height;
    }

    this.gl.uniform2f(this.uResolutionLoc, this.canvasWidth, this.canvasHeight);
    this.gl.uniform2f(this.uTranslateLoc, layer.transform.x, layer.transform.y);
    this.gl.uniform1f(this.uScaleLoc, layer.transform.scale);
    this.gl.uniform1f(this.uRotationLoc, layer.transform.rotation);
    this.gl.uniform1f(this.uOpacityLoc, layer.transform.opacity);
    this.gl.uniform1f(this.uAspectLoc, aspect);

    if (layer.textureId && texInfo) {
      const cached = this.textureCache.get(layer.textureId);
      if (cached) {
        this.gl.activeTexture(this.gl.TEXTURE0 + textureUnit);
        this.gl.bindTexture(this.gl.TEXTURE_2D, cached.texture);
        this.gl.uniform1i(this.uTextureLoc, textureUnit);
        this.gl.uniform1i(this.uHasTextureLoc, 1);
      } else {
        this.gl.uniform1i(this.uHasTextureLoc, 0);
      }
    } else {
      this.gl.uniform1i(this.uHasTextureLoc, 0);
    }

    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
  }

  public render(layers: VideoLayer[]): void {
    this.gl.viewport(0, 0, this.canvasWidth, this.canvasHeight);
    this.gl.clearColor(0.04, 0.04, 0.06, 1.0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);

    this.gl.useProgram(this.program);
    this.bindAttributes();

    const sortedLayers = [...layers].sort((a, b) => a.zIndex - b.zIndex);

    sortedLayers.forEach((layer, index) => {
      this.drawLayer(layer, index);
    });
  }

  public resize(width: number, height: number): void {
    this.canvasWidth = width;
    this.canvasHeight = height;
  }

  public clearCache(): void {
    for (const [, cached] of this.textureCache) {
      this.gl.deleteTexture(cached.texture);
    }
    this.textureCache.clear();
  }

  public getCacheSize(): number {
    return this.textureCache.size;
  }

  public dispose(): void {
    this.clearCache();
    this.gl.deleteBuffer(this.positionBuffer);
    this.gl.deleteBuffer(this.texCoordBuffer);
    this.gl.deleteProgram(this.program);
  }
}
