declare module "*.css";
declare module "*.js" {
  const initOmniForge: () => void;
  export { initOmniForge };
}
