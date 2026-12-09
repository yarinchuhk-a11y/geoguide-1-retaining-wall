# 專案交接說明 / Project Handoff Guide — HK GEO Geoguide 1 Retaining Wall

本文件協助團隊同事喺任何電腦（Windows / Mac）快速上手、使用同繼續開發 **Geoguide 1 香港擋土牆設計系統**。

---

## 1. 本機預覽與 Antigravity 開發流程

1. **喺 Antigravity 打開 `geoguide-1-retaining-wall` 做 Active Workspace**  
   Antigravity 會自動讀取根目錄嘅 **`AGENTS.md`**，掌握香港土力工程處 Geoguide 1（第二版）表 6–7 分項係數、第 6 章土壓力、第 9 章 Vesić 承載力及香港混凝土 2013 配筋條文。
2. **本機預覽（零編譯、免安裝 Node）**：
   ```bash
   python3 -m http.server 8768
   ```
   瀏覽器打開 `http://127.0.0.1:8768/`。
3. **執行自動化驗算測試（macOS）**：
   ```bash
   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_geoguide1.mjs
   ```

---

## 2. 現有 4 大設計模組（HK GEO Geoguide 1 + CoP Concrete 2013）

1. **懸臂式混凝土牆 (RC Cantilever Wall — `Ch. 4, 6, 9, 10`)**：T/L 型擋土牆、斜背牆身、可選底板抗滑鍵與排水減壓、Rankine / Coulomb / Caquot–Kerisel 土壓力、表 6–7 ULS 分項係數（抗滑、抗傾覆、Vesić 承載力）、SLS 中三分之一核（$e \le B/6$）、傳統安全係數對照（1.5 / 2.0 / 3.0）及 **CoP Concrete 2013 牆身／牆趾／牆踵抗彎與表 6.3 抗剪配筋**。
2. **重力式擋土牆 (Mass Concrete / Masonry Gravity Wall — `Ch. 9`)**：梯形斜背重力牆、支援基底後傾角 $\omega$、牆背摩擦角 $\delta$、Geoguide 1 ULS/SLS 無拉力及牆體壓應力檢核。
3. **石籠擋土牆 (Stepped Gabion Wall — `Ch. 9 & Cl. 9.5`)**：2–6 層前台階／背台階石籠、支援 6° 基底後傾、外部穩定性及 **Cl. 9.5 每層石籠接縫內部抗滑與偏心穩定檢核**。
4. **土壓力與承載力參考工具 (Ch. 6 & Ch. 9 Toolbox)**：Rankine / Coulomb / Caquot–Kerisel（對數螺旋安全 $K_p$）/ 靜止土壓力 $K_0$ 並排對比，以及完整 Vesić (1975) 淺基礎承載力係數分解。

---

## 3. 原生 100% 實時公式 Excel (.xlsx) 匯出

所有 4 大模組均支援一鍵匯出原生 `.xlsx` 計算書（零外部依賴）：只有藍底格為輸入常數，所有土壓力係數、力與彎矩、Vesić 承載力係數、鋼筋混凝土配筋、石籠層間穩定表與 `PASS/FAIL` 均為實時 Excel 公式。
