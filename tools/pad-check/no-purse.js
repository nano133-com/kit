// The pad check has no passkey purse: "@nano133/signin/purse" needs a package (nanocurrency-web) that this page does not serve. The sign-in loads it
// only after a passkey, and this page never makes or uses one (no-passkey.js), so this never runs; if it does, the sign-in shows its fault line.
export function signinBody() {
  throw new Error("The pad check has no passkey purse.");
}
