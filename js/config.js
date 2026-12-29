// Online settings. Leave blank for offline play.
// To turn on the GLOBAL leaderboard on your own website, create a free Supabase
// project, run supabase.sql in its SQL editor, then paste the two values here.
window.SB_CONFIG = {
  supabaseUrl: '',      // e.g. 'https://abcd.supabase.co'
  supabaseAnonKey: '',  // the public "anon" key (never the service_role key)
  // Admin passcode: leave unset to use the built-in one. To change it, see README.md.
  adminSalt: '',
  adminHash: '',
  // Co-op uses the free public PeerJS broker. Set {host,port,path,secure} to use your own.
  peer: null
};
