declare module 'jspdf' {
  export class jsPDF {
    constructor(options?: any);
    internal: any;
    setFontSize(size: number): this;
    setTextColor(ch1: number | string, ch2?: number, ch3?: number): this;
    text(text: string | string[], x: number, y: number, options?: any): this;
    line(x1: number, y1: number, x2: number, y2: number): this;
    setDrawColor(ch1: number, ch2?: number, ch3?: number): this;
    setLineWidth(width: number): this;
    addPage(): this;
    getNumberOfPages(): number;
    setPage(pageNumber: number): this;
    save(filename: string): void;
    output(type?: string, options?: any): any;
    [key: string]: any;
  }
}

declare module 'jspdf-autotable' {
  export default function autoTable(doc: any, options: any): void;
}
