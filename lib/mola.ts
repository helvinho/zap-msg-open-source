/** Curvas de mola para animações feitas em JavaScript (as mesmas de --ease-mola no CSS). */
export const MOLA =
  "linear(0, 0.028, 0.102, 0.205, 0.326, 0.452, 0.576, 0.692, 0.795, 0.884, 0.956, 1.013, 1.054, 1.082, 1.099, 1.106, 1.106, 1.1, 1.09, 1.078, 1.064, 1.051, 1.038, 1.026, 1.016, 1.008, 1.001, 0.996, 0.992, 0.99, 0.989, 0.989, 0.989, 0.99, 0.991, 0.993, 0.994, 0.995, 0.997, 0.998, 1)";

export const MOLA_SUAVE =
  "linear(0, 0.025, 0.087, 0.171, 0.267, 0.366, 0.463, 0.553, 0.635, 0.708, 0.77, 0.823, 0.868, 0.904, 0.933, 0.955, 0.973, 0.986, 0.996, 1.002, 1.007, 1.009, 1.011, 1.011, 1.011, 1.01, 1.009, 1.008, 1.007, 1.006, 1.005, 1.004, 1.003, 1.003, 1.002, 1.002, 1.001, 1.001, 1.001, 1, 1)";

export function movimentoReduzido(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
