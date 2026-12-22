/**
 * Skill names that are also ordinary words: "Fluent in English" is not ANSYS Fluent, "Hong Kong" is not
 * the Kong gateway, "shipping containers" are not Docker. Such a word counts as the skill only when the
 * line gives a reason to think so.
 *
 *   hint      words that make the technical meaning clear on their own
 *   neighbour another clearly technical skill named in the same line is reason enough
 *   exact     this exact spelling is reason enough ("REST", "LESS", "IDS")
 *   never     wordings that are always the ordinary meaning
 */
export interface EverydayName {
  hint: RegExp;
  neighbour?: boolean;
  exact?: string;
  never?: RegExp;
}

export const EVERYDAY_NAMES: Readonly<Record<string, EverydayName>> = {
  less: { hint: /\b(?:css|sass|scss|stylus|styling|stylesheets?|bootstrap)\b/i, exact: 'LESS', never: /\bless\s+than\b|\bin\s+less\b|\bfor\s+less\b/i },
  rest: { hint: /\b(?:rest(?:ful)?[\s/-]+(?:apis?|services?|endpoints?|web)|apis?|soap|graphql|grpc|http)\b/i, exact: 'REST', never: /\b(?:the|all\s+the)\s+rest\b/i },
  assembly: { hint: /\bassembly\s+(?:language|code|programming)\b|\b(?:arm|x86|mips|risc-?v|microcontrollers?|firmware|nasm|masm|disassembl\w*|embedded\s+c)\b/i, never: /\bassembly\s+(?:line|lines|shop|unit|drawings?|process|of|plant|area)\b|\b(?:mechanical|sub|final|pcb|product|legislative)\s*-?\s*assembly\b/i },
  scheme: { hint: /\b(?:lisp|haskell|clojure|racket|ocaml|functional\s+programming)\b/i },
  racket: { hint: /\b(?:lisp|haskell|clojure|scheme|ocaml)\b/i },
  shell: { hint: /\bshell[\s-]*(?:script\w*|programming|commands?|automation)\b|\b(?:unix|linux|bash|korn|ksh|powershell)\b/i, neighbour: true, never: /\b(?:at|with|for|by)\s+(?:royal\s+dutch\s+)?shell\b|\bshell\s+(?:india|company|petrol|plc|oil|and\s+tube|structure)\b/i },
  phoenix: { hint: /\b(?:elixir|erlang|liveview|hbase|ecto)\b/i },
  emotion: { hint: /\b(?:styled[\s-]components|css-in-js|mui|chakra)\b/i },
  fiber: { hint: /\b(?:golang|go|gin|echo)\s*(?:[,/&]|and|framework|web|\()/i, never: /\b(?:optical|carbon|glass|dietary)\s+fib(?:er|re)\b|\bfiber\s+(?:optic|cable|network)\b/i },
  echo: { hint: /\b(?:golang|gin|fiber)\b/i, never: /\b(?:amazon|alexa)\s+echo\b/i },
  gin: { hint: /\b(?:golang|go|echo|fiber|gorm|rest|api)\b/i },
  julia: { hint: /\b(?:julia\s+(?:language|programming)|matlab|fortran|numerical|flux\.jl)\b/i, never: /\bjulia\s+[A-Z][a-z]+/ },
  ruby: { hint: /\b(?:rails|sinatra|rspec|gems?|ruby\s+(?:on|developer|engineer|scripts?|code|programming))\b/i, neighbour: true, never: /\bruby\s+(?!On\b|On\s+Rails|Rails|Developer|Engineer|Script|Scripts|Code|Programming|Gems?)[A-Z][a-z]+(?:,|\s+[A-Z])/ },
  rails: { hint: /\b(?:ruby|activerecord|sidekiq|rspec|api|mvc|web)\b/i, never: /\b(?:indian\s+railways|sleepers|track|coach(?:es)?)\b/i },
  spark: { hint: /\b(?:apache|py-?spark|spark\s+(?:sql|streaming|jobs?|clusters?|pipelines?|core|mllib|structured)|big\s*data|etl|databricks|rdds?|dataframes?|data\s+(?:pipelines?|engineer\w*|processing)|distributed)\b/i, neighbour: true, never: /\bspark\s+(?:interest|curiosity|joy|innovation|creativity|conversation|discussion|growth|change|engagement)\b|\b(?:to|helped|that)\s+spark\s+(?!jobs?|sql|streaming)[a-z]+/i },
  relay: { hint: /\bgraphql\b/i },
  containers: { hint: /\b(?:docker|kubernetes|k8s|podman|ecs|eks|gke|aks|orchestrat\w*|containeri[sz]\w*|microservices?|images?|registry|cloud|deploy\w*)\b/i, never: /\b(?:shipping|cargo|freight|storage|food|waste|refrigerated|sea|empty|20\s*ft|40\s*ft)\s+containers\b|\bcontainers\s+(?:from|to|at)\s+the\s+(?:port|yard|dock)\b/i },
  render: { hint: /\b(?:render\.com|vercel|netlify|heroku|railway|fly\.io|hosted\s+on\s+render|deploy\w*\s+(?:\w+\s+){0,3}(?:on|to|via)\s+render)\b/i },
  fluent: { hint: /\b(?:ansys|cfd|openfoam|star-?ccm|cfx|mesh\w*|turbulence|fluid|thermal|aerodynamic\w*|simulation)\b/i, never: /\bfluent\s+(?:in|with|english|hindi|telugu|tamil|speaker|communicat\w*|written|spoken)\b/i },
  yarn: { hint: /\b(?:npm|pnpm|webpack|node(?:\.?js)?|package\s+manager|hadoop|hdfs|mapreduce|javascript|typescript)\b/i, never: /\b(?:cotton|wool\w*|fabric|textile|spinning|knit\w*)\b/i },
  kong: { hint: /\b(?:api|gateway|nginx|microservices?|apigee)\b/i, never: /\bhong\s+kong\b/i },
  ids: { hint: /\b(?:ips|intrusion|firewall|siem|snort|suricata)\b/i, exact: 'IDS' },
  ips: { hint: /\b(?:ids|intrusion|firewall|siem|snort|suricata)\b/i, exact: 'IPS', never: /\bips\s+(?:officer|addresses)\b/i },
  expo: { hint: /\b(?:react\s+native|expo\s+(?:go|sdk|cli|router)|mobile\s+app|eas)\b/i, never: /\b(?:trade|auto|career|job|education|science|tech)\s+expo\b/i },
  cdc: { hint: /\b(?:debezium|change\s+data|kafka|replication|binlog|oracle\s+goldengate|streaming|cdc\s+pipelines?|etl|clock\s+domain)\b/i, never: /\bcdc\s+(?:guidelines?|protocols?|recommendations?)\b/i },
  pic: { hint: /\b(?:microcontrollers?|mcu|avr|arduino|8051|embedded|firmware|stm32|proteus|mplab)\b/i },
  angular: { hint: /\bangular\s*(?:js|\d+|cli|material|universal|developer|components?|apps?|application|front\w*)\b/i, neighbour: true, never: /\bangular\s+(?:contact|velocity|momentum|displacement|misalignment|position)\b/i },
  dart: { hint: /\b(?:flutter|dart\s+(?:sdk|language|programming))\b/i, neighbour: true, never: /\bdart\s*boards?\b/i },
  celery: { hint: /\b(?:redis|rabbitmq|django|flask|python|task\s+queues?|workers?|broker|async\w*|background\s+(?:jobs?|tasks?))\b/i, never: /\b(?:salads?|vegetables?|soup)\b/i },
  claude: { hint: /\b(?:anthropic|llms?|gpt|openai|gemini|prompt\w*|ai|langchain|sonnet|opus|haiku|cursor)\b/i },
  gemini: { hint: /\b(?:google|llms?|gpt|openai|claude|prompt\w*|ai|langchain|api|genai)\b/i },
  lighthouse: { hint: /\b(?:performance|web|scores?|seo|accessibility|vitals|audits?|page|google|chrome|lcp|cls|pwa)\b/i, never: /\blighthouse\s+(?:mural|project|keeper|school|foundation|trust)\b/i },
  helm: { hint: /\b(?:kubernetes|k8s|helm\s+charts?|argocd|eks|gke|aks|deploy\w*)\b/i, never: /\bat\s+the\s+helm\b/i },
  prophet: { hint: /\b(?:forecast\w*|time[\s-]series|arima|sarima|facebook|xgboost|lstm|seasonal\w*)\b/i },
  envoy: { hint: /\b(?:istio|service\s+mesh|sidecar|proxy|nginx|kubernetes|grpc)\b/i },
  raft: { hint: /\b(?:consensus|paxos|leader\s+election|distributed|replicat\w*|etcd|quorum)\b/i, never: /\braft\s+(?:foundation|on)\b|\blife\s*rafts?\b/i },
  remix: { hint: /\b(?:react|next\.?js|vite|typescript|ssr|solidity)\b/i, never: /\bremix\s+(?:song|music|track)\b/i },
  bun: { hint: /\b(?:javascript|typescript|node(?:\.?js)?|deno|npm|runtime|elysia|hono)\b/i },
  cam: { hint: /\b(?:cad|cnc|mastercam|toolpath|machining|g-?code|nx|solidworks|milling)\b/i, never: /\bcam\s*(?:shaft|belts?|follower)\b/i },
  transformers: { hint: /\b(?:hugging|bert|gpt|nlp|llms?|attention|fine-?tun\w*|pytorch|tensorflow|text|language\s+models?|encoder|deep\s+learning|vision)\b/i, never: /\b(?:kv|kva|mva|volt\w*|electrical|power|distribution|switchgear|substation|relay|winding|oil)\b/i },
  mocking: { hint: /\b(?:test\w*|junit|mockito|jest|pytest|stubs?|unit)\b/i },
  monitoring: { hint: /\b(?:systems?|applications?|apps?|infra\w*|servers?|alert\w*|dashboards?|uptime|logs?|logging|services?|production|network|cloud|metrics|observability|performance|latency|incidents?|pipelines?|deploy\w*|models?|sre|devops|tools?)\b/i, neighbour: true, never: /\b(?:patients?|students?|staff|site|construction|budget|fetal|glucose|vitals|crop|attendance|inventory|stock|expenses?)\s+monitoring\b|\bmonitoring\s+(?:of\s+|and\s+\w+\s+(?:of\s+)?)?(?:patients?|students?|staff|vitals|site|budgets?|reports?|attendance|stock|expenses?|construction|guards?)\b/i },
  deployment: { hint: /\b(?:software|applications?|apps?|production|servers?|cloud|release\w*|environments?|staging|code|builds?|websites?|web|models?|services?|pipelines?|ci|downtime|systems?|containers?|solutions?|features?|testing|development|maintenance|automat\w*|script\w*|infrastructure|platforms?|technical)\b/i, neighbour: true, never: /\b(?:guards?|troops?|manpower|staff|personnel|workforce|volunteers|vehicles?|resources?)\b/i },
  deployed: { hint: /\b(?:software|applications?|apps?|production|servers?|cloud|releases?|environments?|staging|code|builds?|websites?|web|models?|services?|pipelines?|downtime|systems?|containers?|solutions?|features?|infrastructure|platforms?|apis?|dashboards?|bots?|vercel|netlify|heroku|render)\b/i, neighbour: true, never: /\bdeployed\s+(?:\d+\s+)?(?:\w+\s+)?(?:guards?|troops?|staff|personnel|volunteers|vehicles?|workers?|people)\b/i },
  'load balancing': { hint: /./, never: /\b(?:electrical|phases?|transformers?|kv|kva|feeders?|panel|generators?|line\s+balancing)\b/i },
  can: { hint: /\bcan[\s-]*(?:bus|fd|protocol|interface|open)\b|\b(?:i2c|spi|uart|lin|ecus?|automotive|canoe|canalyzer|autosar|modbus)\b/i },
  rtl: { hint: /\b(?:react|jest|vitest|testing\s+library|component\s+tests?)\b/i, never: /\b(?:verilog|systemverilog|vhdl|vlsi|asic|fpga|synthesis|simulat\w*|uvm|vcs|lint|soc)\b/i },
  // Business words with a common second meaning.
  ceo: { hint: /./, never: /\b(?:to|with|by|for|from|assist\w*|support\w*|met)\s+(?:the\s+|our\s+)?(?:founder\s*(?:and|&|\/)\s*)?ceo\b|\bceo(?:['’]s)?\s+office\b/i },
  'senior leadership': { hint: /./, never: /\b(?:to|with|by|for|from)\s+(?:the\s+)?senior\s+leadership\b/i },
  'executive team': { hint: /./, never: /\b(?:to|with|by|for|from)\s+(?:the\s+)?executive\s+team\b/i },
  'c-suite': { hint: /./, never: /\b(?:to|with|by|for|from)\s+(?:the\s+)?c-suite\b/i },
  'c-level': { hint: /./, never: /\b(?:to|with|by|for|from)\s+(?:the\s+)?c-level\b/i },
  'board of directors': { hint: /./, never: /\b(?:to|with|by|for|from)\s+(?:the\s+)?board\s+of\s+directors\b/i },
  supervision: { hint: /./, never: /\bunder\s+(?:the\s+)?(?:\w+\s+){0,3}supervision\b|\b(?:minimal|little|without|no|limited|close|direct)\s+supervision\b/i },
  receiving: { hint: /\b(?:goods|shipments?|shipping|warehouse|inventory|stock|dock|materials?|deliver(?:y|ies)|cargo|parcels?|storage|dispatch)\b/i },
  transportation: { hint: /\b(?:logistics?|goods|fleet|vehicles?|freight|shipments?|cargo|routes?|carriers?|warehous\w*|trucks?|supply)\b/i, never: /\btransportation\s+(?:provided|allowance|facility|benefits?)\b|\breliable\s+transportation\b/i },
  dispatch: { hint: /\b(?:goods|shipments?|orders?|warehouse|material|vehicles?|logistics|courier|parcels?|transport\w*|stock|deliver\w*|finished)\b/i },
  licensing: { hint: /\b(?:trademarks?|brands?|ip|intellectual|patents?|licensees?|agreements?|royalt\w*|product\s+licensing|copyrights?)\b/i },
  agreements: { hint: /\b(?:draft\w*|contracts?|legal|negotiat\w*|vendors?|leases?|loan|mou|nda|review\w*|licens\w*)\b/i },
  painting: { hint: /\b(?:art\w*|canvas|oil|water\s*colou?rs?|portraits?|murals?|illustrat\w*|sketch\w*|drawing|acrylic)\b/i, never: /\bpainting\s+of\s+(?:pipes?|walls?|tanks?|structures?)\b/i },
  scm: { hint: /\b(?:supply|procurement|vendors?|erp|logistics|material\w*|inventory|warehouse|sap)\b/i, never: /\b(?:git|svn|bitbucket|source\s+c(?:ode|ontrol)|clearcase|perforce)\b/i },
  vcs: { hint: /\b(?:verilog|systemverilog|uvm|synopsys|simulat\w*|verdi|questa\w*|rtl|vlsi|xcelium|modelsim|asic|regressions?|coverage|testbench\w*)\b/i, never: /\b(?:git|svn|github|bitbucket|mercurial|version\s+control)\b/i },
  selling: { hint: /./, never: /\bbest[\s-]selling\b/i },
  coaching: { hint: /\b(?:teams?|staff|employees?|agents?|juniors?|mentor\w*|leaders?|associates?|performance|members?|reps?|managers?|engineers?|developers?)\b/i, never: /\bcoaching\s+(?:class(?:es)?|institute|cent(?:er|re))\b|\b(?:olympiad|exam|jee|neet|cricket|football|sports)\s+coaching\b/i },
  induction: { hint: /./, never: /\binduction\s+(?:motors?|cook\w*|heat\w*|furnace|coils?)\b/i },
  'financial services': { hint: /./, never: /\bfinancial\s+services\s+(?:firms?|compan\w*|industry|organi[sz]ations?|sector|clients?|customers?|domain|technology)\b/i },
  theatre: { hint: /./, never: /\boperation\s+theatre\b|\bot\s+theatre\b/i },
};
