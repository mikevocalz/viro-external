// Local type shim for expo-modules-core.
//
// This package peer-depends on expo-modules-core but does NOT install it as a
// devDep — installing at the workspace level puts a second expo-modules-core
// copy on the host app's autolink search path, and that copy can be
// incompatible with the host's RN version.
// The real module is resolved at runtime through the host app's dep tree.
declare module 'expo-modules-core' {
  export function requireOptionalNativeModule<T = unknown>(name: string): T | null;
  export function requireNativeModule<T = unknown>(name: string): T;
}
