// Marks in the logo files that were drawn to resemble a brand and are not the brand's own artwork.
// Pages that show real employers pass `realOnly`, and these companies get their initials instead.
export const HAND_DRAWN_LOGOS: ReadonlySet<string> = new Set((
  'abb absolutdata alphagrep alstom analogdevices appknox appliedmaterials aptiv axisbank bajajfinserv barclays birlasoft blackbuck blinkit bnymellon '
  + 'browserstack bytexl cams capgemini chargebee checkpoint checkpoint_india clevertap coforge concertai conneqt continental course5 cred cyient cyware '
  + 'danfoss darwinbox delhivery deloitte deloitte_usi deshaw dream11 dreamgames dxc dxc_technology eaton emerson esteeadvisors ey ey_gds fidelityintl '
  + 'fractal freshworks futuresfirst garmin genpact goldman goldman_sachs_india goldmansachs graviton groww happiestminds harman hexaware honeywell '
  + 'humansecurity incedo inmobi intellectdesign jio jpmc jpmorgan jupiter kla kotak kpit kpmg kpmg_gs l_t_tech lamresearch latentview leadsquared licious '
  + 'lnt ltimindtree macquarie mastek mastercard meesho micron moengage morgan morganstanley mphasis mpl mu_sigma natwest navi newgensoftware nielseniq '
  + 'ninjacart northerntrust nucleussoftware nxp nxtwave nykaa persistentsystems physicswallah pinelabs pinterest polestar policybazaar porter pwc '
  + 'pwc_india_ac quadeye quantiphi quickheal rapido reliancejio renesas rockwell safe_security sanradiance sasken sbi scaler schneider seagate seqrite sgs '
  + 'shadowfax shiprocket siemenshealthineers sigmoid slice smarsh socgen sonatasoftware spinny standardchartered statebankofindia statestreet stmicro '
  + 'syrmasgs tac_security tanlaplatforms tataconsultancyservices tataelxsi tatamotors tcs texasinstruments tigeranalytics tmgindia tredence ugam upstox '
  + 'urbancompany valeo visteon wakefit westerndigital wijungle worldquant zeetech zensar zeta zf '
).trim().split(/\s+/),
);
