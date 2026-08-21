/*
 * Mihomo JavaScript 覆写 - Android 专用最终版（FCM + Claude）
 * 适用：Clash Party / Mihomo Party / Clash Verge Rev 等支持 main(config) 的客户端
 *
 * 使用方式：
 * 1. 正常导入你的节点订阅。
 * 2. 新建 JavaScript 覆写，导入本文件。
 * 3. 将本覆写绑定到对应订阅。
 *
 * 本脚本保留订阅中的 proxies 和 proxy-providers，
 * 仅重建通用设置、TUN、DNS、策略组和规则。
 * 推荐使用 Mihomo v1.19.29 或更高稳定版。
 */

function main(config) {
  if (!config || typeof config !== "object") {
    throw new Error("无效的订阅配置");
  }

  var testUrl = "https://cp.cloudflare.com/generate_204";
  var fcmTestUrl = "https://www.gstatic.com/generate_204";

  var regionPatterns = {
    hongKong: "🇭🇰|香港|港节点|\\bHK(?:\\b|(?=\\d))|Hong ?Kong",
    japan: "🇯🇵|日本|东京|東京|大阪|埼玉|\\bJP(?:\\b|(?=\\d))|Japan|Tokyo|Osaka",
    singapore: "🇸🇬|新加坡|狮城|獅城|\\bSG(?:\\b|(?=\\d))|Singapore",
    unitedStates: "🇺🇸|美国|美國|美西|美东|美東|洛杉矶|洛杉磯|西雅图|西雅圖|圣何塞|聖何塞|纽约|紐約|达拉斯|達拉斯|硅谷|矽谷|芝加哥|华盛顿|華盛頓|\\bUS(?:A)?(?:\\b|(?=\\d))|United States|Los Angeles|Seattle|San Jose|New York|Dallas|Silicon Valley|Chicago|Washington"
  };

  var filters = {};
  Object.keys(regionPatterns).forEach(function (region) {
    filters[region] = "(?i)(" + regionPatterns[region] + ")";
  });

  var knownRegionFilter =
    "(?i)(" +
    Object.keys(regionPatterns).map(function (region) {
      return regionPatterns[region];
    }).join("|") +
    ")";

  var invalidNodeFilter =
    "(?i)(剩余流量|流量剩余|到期|过期|有效期|套餐|官网|网站|客服|公告|群组|邀请|重置|traffic|expire|expiry|website|official|support)";
  var builtInProxyTypes =
    "Direct|Reject|RejectDrop|Compatible|Pass|PassRule|Rematch|Dns";

  function combineExcludeFilters() {
    var fragments = Array.prototype.slice.call(arguments).map(function (filter) {
      return filter.slice(5, -1);
    });

    return "(?i)(" + fragments.join("|") + ")";
  }

  function manualGroup(name, filter) {
    return {
      name: name,
      type: "select",
      "include-all": true,
      filter: filter,
      "exclude-filter": invalidNodeFilter,
      "exclude-type": builtInProxyTypes,
      "empty-fallback": "REJECT"
    };
  }

  // 为订阅型 proxy-provider 补充健康检查。
  // 保留订阅原有参数，仅补充可靠的缺省值。
  if (config["proxy-providers"] && typeof config["proxy-providers"] === "object") {
    Object.keys(config["proxy-providers"]).forEach(function (providerName) {
      var provider = config["proxy-providers"][providerName];

      if (provider && typeof provider === "object") {
        var healthCheck = provider["health-check"] || {};

        if (typeof healthCheck.enable === "undefined") {
          healthCheck.enable = true;
        }

        if (!healthCheck.url) {
          healthCheck.url = testUrl;
        }

        if (typeof healthCheck.interval === "undefined") {
          healthCheck.interval = 600;
        }

        if (typeof healthCheck.timeout === "undefined") {
          healthCheck.timeout = 5000;
        }

        if (typeof healthCheck.lazy !== "boolean") {
          healthCheck.lazy = true;
        }

        if (
          healthCheck.url === testUrl &&
          typeof healthCheck["expected-status"] === "undefined"
        ) {
          healthCheck["expected-status"] = 204;
        }

        provider["health-check"] = healthCheck;
      }
    });
  }

  config["mode"] = "rule";
  config["ipv6"] = true;
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;
  config["find-process-mode"] = "strict";

  var profileConfig =
    config["profile"] && typeof config["profile"] === "object"
      ? config["profile"]
      : {};
  profileConfig["store-selected"] = true;
  profileConfig["store-fake-ip"] = true;
  config["profile"] = profileConfig;

  config["geodata-mode"] = true;
  config["geodata-loader"] = "memconservative";
  config["geo-auto-update"] = true;
  config["geo-update-interval"] = 72;
  var geoxUrl =
    config["geox-url"] && typeof config["geox-url"] === "object"
      ? config["geox-url"]
      : {};
  if (!geoxUrl.geoip) {
    geoxUrl.geoip = "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geoip.dat";
  }
  if (!geoxUrl.geosite) {
    geoxUrl.geosite = "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geosite.dat";
  }
  if (!geoxUrl.mmdb) {
    geoxUrl.mmdb = "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geoip.metadb";
  }
  if (!geoxUrl.asn) {
    geoxUrl.asn = "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/GeoLite2-ASN.mmdb";
  }
  config["geox-url"] = geoxUrl;

  var tunConfig =
    config["tun"] && typeof config["tun"] === "object"
      ? config["tun"]
      : {};
  tunConfig.enable = true;
  tunConfig.stack = "mixed";
  tunConfig["auto-route"] = true;
  tunConfig["auto-detect-interface"] = true;
  tunConfig["strict-route"] = true;
  tunConfig["dns-hijack"] = ["any:53", "tcp://any:53"];
  config["tun"] = tunConfig;

  config["sniffer"] = {
    enable: true,
    "force-dns-mapping": true,
    "parse-pure-ip": true,
    "override-destination": false,
    sniff: {
      HTTP: {
        ports: [80, "8080-8880"],
        "override-destination": true
      },
      TLS: {
        ports: [443, 8443]
      },
      QUIC: {
        ports: [443, 8443]
      }
    }
  };

  config["dns"] = {
    enable: true,
    ipv6: true,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-range6": "fdfe:dcba:9876::1/64",
    "cache-algorithm": "arc",
    "prefer-h3": false,
    "respect-rules": true,
    "use-hosts": true,
    "use-system-hosts": true,
    "fake-ip-filter-mode": "blacklist",
    "fake-ip-filter": [
      "*.lan",
      "*.local",
      "+.home.arpa",
      "localhost",
      "geosite:private",
      "+.msftconnecttest.com",
      "+.msftncsi.com",
      "*.steamcontent.com",
      "*.steamserver.net",
      "*.steamstatic.com",
      "*.steamusercontent.com",
      "*.akamaihd.net",
      "*.akamaized.net",
      "time.*.com",
      "time.*.gov",
      "pool.ntp.org"
    ],
    "default-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "proxy-server-nameserver": [
      "https://doh.pub/dns-query#DIRECT",
      "https://dns.alidns.com/dns-query#DIRECT"
    ],
    "direct-nameserver": [
      "system://",
      "https://doh.pub/dns-query#DIRECT",
      "https://dns.alidns.com/dns-query#DIRECT"
    ],
    nameserver: [
      "https://1.1.1.1/dns-query#DNS-PROXY",
      "https://8.8.8.8/dns-query#DNS-PROXY"
    ],
    "nameserver-policy": {
      "geosite:private": "system://",
      "geosite:cn,steam@cn,category-games@cn": [
        "https://doh.pub/dns-query#DIRECT",
        "https://dns.alidns.com/dns-query#DIRECT"
      ]
    }
  };

  config["proxy-groups"] = [
    // ========================================================
    // 第一部分：日常业务策略
    // ========================================================
    {
      name: "默认代理",
      type: "select",
      proxies: [
        "稳定自动",
        "全局测速",
        "香港节点",
        "新加坡节点",
        "日本节点",
        "美国节点",
        "其他节点",
        "全部节点"
      ]
    },
    {
      name: "AI服务",
      type: "select",
      proxies: [
        "稳定自动",
        "美国节点",
        "新加坡节点",
        "日本节点",
        "香港节点",
        "其他节点",
        "全部节点"
      ]
    },
    {
      name: "Google服务",
      type: "select",
      proxies: [
        "稳定自动",
        "新加坡节点",
        "日本节点",
        "美国节点",
        "香港节点",
        "其他节点",
        "全部节点"
      ]
    },
    {
      name: "FCM推送",
      type: "select",
      proxies: [
        "FCM稳定",
        "新加坡节点",
        "日本节点",
        "香港节点",
        "美国节点",
        "其他节点",
        "稳定自动",
        "DIRECT",
        "全部节点"
      ]
    },
    {
      name: "Telegram",
      type: "select",
      proxies: [
        "稳定自动",
        "新加坡节点",
        "香港节点",
        "日本节点",
        "美国节点",
        "其他节点",
        "全部节点"
      ]
    },
    {
      name: "Emby",
      type: "select",
      proxies: [
        "稳定自动",
        "香港节点",
        "日本节点",
        "新加坡节点",
        "美国节点",
        "其他节点",
        "DIRECT",
        "全部节点"
      ]
    },
    {
      name: "Spotify",
      type: "select",
      proxies: [
        "DIRECT",
        "稳定自动",
        "香港节点",
        "日本节点",
        "新加坡节点",
        "美国节点",
        "其他节点",
        "全部节点"
      ]
    },
    {
      name: "Steam商店社区",
      type: "select",
      proxies: [
        "稳定自动",
        "香港节点",
        "日本节点",
        "新加坡节点",
        "美国节点",
        "其他节点",
        "DIRECT",
        "全部节点"
      ]
    },
    {
      name: "Steam下载",
      type: "select",
      proxies: [
        "DIRECT",
        "Steam代理",
        "稳定自动",
        "香港节点",
        "日本节点",
        "新加坡节点",
        "美国节点"
      ]
    },
    {
      name: "Steam代理",
      type: "select",
      proxies: [
        "稳定自动",
        "香港节点",
        "日本节点",
        "新加坡节点",
        "美国节点",
        "DIRECT"
      ]
    },
    {
      name: "游戏联机",
      type: "select",
      proxies: [
        "DIRECT",
        "稳定自动",
        "香港节点",
        "日本节点",
        "新加坡节点",
        "美国节点",
        "其他节点",
        "全部节点"
      ]
    },

    // ========================================================
    // 第二部分：地区手动选择
    // ========================================================
    manualGroup("香港节点", filters.hongKong),
    manualGroup("新加坡节点", filters.singapore),
    manualGroup("日本节点", filters.japan),
    manualGroup("美国节点", filters.unitedStates),
    {
      name: "其他节点",
      type: "select",
      "include-all": true,
      "exclude-filter": combineExcludeFilters(knownRegionFilter, invalidNodeFilter),
      "exclude-type": builtInProxyTypes,
      "empty-fallback": "REJECT"
    },
    {
      name: "全部节点",
      type: "select",
      "include-all": true,
      "exclude-filter": invalidNodeFilter,
      "exclude-type": builtInProxyTypes,
      "empty-fallback": "REJECT"
    },

    // ========================================================
    // 第三部分：内部自动策略
    // hidden: true，客户端支持时不在顶层显示
    // ========================================================
    {
      name: "稳定自动",
      type: "fallback",
      "include-all": true,
      "exclude-filter": invalidNodeFilter,
      "exclude-type": builtInProxyTypes,
      "empty-fallback": "REJECT",
      url: testUrl,
      interval: 300,
      timeout: 5000,
      "max-failed-times": 3,
      "expected-status": 204,
      lazy: true,
      hidden: true
    },
    {
      name: "全局测速",
      type: "url-test",
      "include-all": true,
      "exclude-filter": invalidNodeFilter,
      "exclude-type": builtInProxyTypes,
      "empty-fallback": "REJECT",
      url: testUrl,
      interval: 300,
      tolerance: 50,
      timeout: 5000,
      "max-failed-times": 3,
      "expected-status": 204,
      lazy: true,
      hidden: true
    },

    // ========================================================
    // FCM 专用稳定策略
    // 直接在全部真实节点中按候选顺序故障转移，不追逐最低延迟。
    // ========================================================
    {
      name: "FCM稳定",
      type: "fallback",
      "include-all": true,
      "exclude-filter": invalidNodeFilter,
      "exclude-type": builtInProxyTypes,
      "empty-fallback": "REJECT",
      url: fcmTestUrl,
      interval: 300,
      timeout: 5000,
      "max-failed-times": 3,
      "expected-status": 204,
      lazy: true,
      hidden: true
    },

    // DNS 内部出口
    {
      name: "DNS-PROXY",
      type: "select",
      hidden: true,
      proxies: ["稳定自动"]
    }
  ];

  config["rules"] = [
    "GEOSITE,private,DIRECT",
    "GEOIP,private,DIRECT,no-resolve",

    // Firebase Cloud Messaging / Android Transport Layer
    // 官方主机名与注册端点。
    "DOMAIN-REGEX,^(mtalk|mtalk4|mtalk-staging|mtalk-dev|alt[1-8]-mtalk)\\.google\\.com$,FCM推送",
    "DOMAIN,android.apis.google.com,FCM推送",
    "DOMAIN,device-provisioning.googleapis.com,FCM推送",
    "DOMAIN,firebaseinstallations.googleapis.com,FCM推送",
    "DOMAIN,fcm.googleapis.com,FCM推送",
    "DOMAIN,iid.googleapis.com,FCM推送",

    // FCM 通常使用 TCP 5228，必要时回退到 5229/5230。
    // 使用端口兜底可覆盖直接连接 Google IP、域名不可见等情况。
    "AND,((NETWORK,TCP),(DST-PORT,5228-5230)),FCM推送",

    "DOMAIN-SUFFIX,spotify.com,Spotify",
    "DOMAIN-SUFFIX,spotifycdn.com,Spotify",
    "DOMAIN-SUFFIX,scdn.co,Spotify",
    "DOMAIN-SUFFIX,pscdn.co,Spotify",
    "DOMAIN-SUFFIX,spoti.fi,Spotify",
    "GEOSITE,spotify,Spotify",

    // Steam 下载 CDN：默认由 Steam下载 选择组使用 DIRECT，必要时可切换 Steam代理。
    // 这些精确后缀规则必须放在 GEOSITE 规则之前，避免被 steam@cn 提前匹配。
    "DOMAIN-SUFFIX,steamcontent.com,Steam下载",
    "DOMAIN-SUFFIX,steamserver.net,Steam下载",
    "DOMAIN-SUFFIX,steamstatic.com,Steam下载",
    "DOMAIN-SUFFIX,steamusercontent.com,Steam下载",
    "DOMAIN-SUFFIX,akamaihd.net,Steam下载",
    "DOMAIN-SUFFIX,akamaized.net,Steam下载",

    "GEOSITE,steam@cn,DIRECT",
    "GEOSITE,category-games@cn,DIRECT",

    "DOMAIN,store.steampowered.com,Steam商店社区",
    "DOMAIN,help.steampowered.com,Steam商店社区",
    "DOMAIN,checkout.steampowered.com,Steam商店社区",
    "DOMAIN-SUFFIX,steamcommunity.com,Steam商店社区",
    "DOMAIN-SUFFIX,steam-chat.com,Steam商店社区",
    "GEOSITE,steam,Steam商店社区",

    // Android Steam Mobile：未被上方域名规则命中的 App 流量走商店/社区策略。
    // 下载 CDN 规则在前，Steam下载开关可正常生效；官方包名：
    // com.valvesoftware.android.steam.community
    "PROCESS-NAME,com.valvesoftware.android.steam.community,Steam商店社区",

    "DOMAIN,emby.noteit.eu.org,Emby",
    "DOMAIN,lite.cn2gias.uk,Emby",

    "DOMAIN,gemini.google.com,Google服务",
    "DOMAIN,aistudio.google.com,Google服务",
    "DOMAIN-SUFFIX,ai.google.dev,Google服务",
    "DOMAIN-SUFFIX,generativelanguage.googleapis.com,Google服务",
    "DOMAIN,optimizationguide-pa.googleapis.com,Google服务",
    "DOMAIN,notebooklm.google.com,Google服务",
    "GEOSITE,youtube,Google服务",
    "GEOSITE,google,Google服务",

    // Claude / Anthropic 归入 AI 服务，不单独建立手机端分流。
    "DOMAIN-SUFFIX,anthropic.com,AI服务",
    "DOMAIN-SUFFIX,anthropic-ai.com,AI服务",
    "DOMAIN-SUFFIX,claude.ai,AI服务",
    "DOMAIN-SUFFIX,claude.com,AI服务",
    "DOMAIN-SUFFIX,clau.de,AI服务",
    "DOMAIN-SUFFIX,claudeusercontent.com,AI服务",
    "DOMAIN-SUFFIX,claudemcpclient.com,AI服务",
    "DOMAIN-SUFFIX,claudemcpcontent.com,AI服务",
    "DOMAIN,anthropic.auth0.com,AI服务",
    "DOMAIN,anthropic-com.ghost.io,AI服务",
    "DOMAIN,anthropic.com.cdn.cloudflare.net,AI服务",
    "DOMAIN,servd-anthropic-website.b-cdn.net,AI服务",
    "IP-CIDR,160.79.104.0/23,AI服务,no-resolve",
    "IP-CIDR6,2607:6bc0::/48,AI服务,no-resolve",

    "DOMAIN-SUFFIX,chatgpt.com,AI服务",
    "DOMAIN-SUFFIX,openai.com,AI服务",
    "DOMAIN-SUFFIX,oaistatic.com,AI服务",
    "DOMAIN-SUFFIX,oaiusercontent.com,AI服务",
    "DOMAIN-SUFFIX,perplexity.ai,AI服务",
    "DOMAIN-SUFFIX,x.ai,AI服务",
    "DOMAIN-SUFFIX,grok.com,AI服务",
    "DOMAIN-SUFFIX,copilot.microsoft.com,AI服务",
    "DOMAIN-SUFFIX,githubcopilot.com,AI服务",
    "GEOSITE,openai,AI服务",
    "GEOSITE,category-ai-!cn,AI服务",

    "GEOSITE,telegram,Telegram",

    "GEOSITE,geolocation-!cn,默认代理",
    "GEOSITE,cn,DIRECT",

    "GEOIP,telegram,Telegram,no-resolve",
    "GEOIP,google,Google服务,no-resolve",
    "GEOIP,CN,DIRECT,no-resolve",

    "MATCH,默认代理"
  ];

  return config;
}
