declare module 'jszip' {
  export default class JSZip {
    file(name: string, data: Blob | string, options?: { compression?: string }): this;
    generateAsync(options: { type: 'blob' }): Promise<Blob>;
  }
}
