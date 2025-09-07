declare module 'sockjs-client' {
  export interface SockJSOptions {
    server?: string;
    transports?: string | string[];
    sessionId?: number | (() => string);
  }

  export default class SockJS {
    constructor(url: string, _reserved?: any, options?: SockJSOptions);

    readyState: number;
    url: string;

    onopen: (e: Event) => void;
    onmessage: (e: MessageEvent) => void;
    onclose: (e: CloseEvent) => void;

    send(data: string): void;
    close(code?: number, reason?: string): void;

    static CONNECTING: number;
    static OPEN: number;
    static CLOSING: number;
    static CLOSED: number;
  }
}