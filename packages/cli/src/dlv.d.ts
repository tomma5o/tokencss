declare module "dlv" {
  export default function dlv(
    obj: any,
    key: string | string[],
    def?: any,
    p?: number,
    undef?: any,
  ): any;
}
