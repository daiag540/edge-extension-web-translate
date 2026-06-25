/**
 * Preset domain glossaries — ready-to-use terminology sets for common
 * vertical domains. Users can enable/disable these and add their own.
 *
 * Each entry maps a source term to the preferred target translation.
 * These are designed as starting points — users should review and
 * customize for their specific use case.
 */
import type { GlossaryEntry, GlossaryDomain } from '@/types'

export const PRESET_DOMAINS: GlossaryDomain[] = [
  {
    id: 'tech',
    name: 'Technology / IT',
    description: 'Software, hardware, and general technology terminology',
    color: '#3b82f6',
  },
  {
    id: 'medical',
    name: 'Medical / Healthcare',
    description: 'Clinical, pharmaceutical, and biomedical terminology',
    color: '#ef4444',
  },
  {
    id: 'legal',
    name: 'Legal',
    description: 'Legal documents, contracts, and regulatory terminology',
    color: '#8b5cf6',
  },
  {
    id: 'finance',
    name: 'Finance / Business',
    description: 'Financial markets, accounting, and business terminology',
    color: '#f59e0b',
  },
  {
    id: 'gaming',
    name: 'Gaming',
    description: 'Video game and esports terminology',
    color: '#10b981',
  },
  {
    id: 'academic',
    name: 'Academic / Research',
    description: 'Academic writing and research methodology terminology',
    color: '#6366f1',
  },
]

/**
 * Preset glossary entries. The source is English; the target is Simplified Chinese.
 * Users can add more language pairs via the options page.
 *
 * Only a representative sample is included here — the goal is to demonstrate
 * the system, not to be exhaustive.
 */
export const PRESET_ENTRIES: GlossaryEntry[] = [
  // ── Technology ──────────────────────────────────────────
  genEntry('tech', 'deployment', '部署'),
  genEntry('tech', 'repository', '仓库'),
  genEntry('tech', 'middleware', '中间件'),
  genEntry('tech', 'framework', '框架'),
  genEntry('tech', 'containerization', '容器化'),
  genEntry('tech', 'orchestration', '编排'),
  genEntry('tech', 'rollback', '回滚'),
  genEntry('tech', 'endpoint', '端点'),
  genEntry('tech', 'token', '令牌'),
  genEntry('tech', 'payload', '载荷'),

  // ── Medical ─────────────────────────────────────────────
  genEntry('medical', 'hypertension', '高血压'),
  genEntry('medical', 'myocardial infarction', '心肌梗死'),
  genEntry('medical', 'cerebrovascular accident', '脑血管意外'),
  genEntry('medical', 'antibiotic', '抗生素'),
  genEntry('medical', 'contraindication', '禁忌症'),
  genEntry('medical', 'prognosis', '预后'),
  genEntry('medical', 'metastasis', '转移'),
  genEntry('medical', 'remission', '缓解'),
  genEntry('medical', 'biomarker', '生物标志物'),

  // ── Legal ───────────────────────────────────────────────
  genEntry('legal', 'plaintiff', '原告'),
  genEntry('legal', 'defendant', '被告'),
  genEntry('legal', 'jurisdiction', '管辖权'),
  genEntry('legal', 'liability', '责任'),
  genEntry('legal', 'indemnification', '赔偿'),
  genEntry('legal', 'arbitration', '仲裁'),
  genEntry('legal', 'force majeure', '不可抗力'),
  genEntry('legal', 'intellectual property', '知识产权'),
  genEntry('legal', 'breach of contract', '违约'),

  // ── Finance ─────────────────────────────────────────────
  genEntry('finance', 'dividend', '股息'),
  genEntry('finance', 'leverage', '杠杆'),
  genEntry('finance', 'derivative', '衍生品'),
  genEntry('finance', 'hedge fund', '对冲基金'),
  genEntry('finance', 'liquidity', '流动性'),
  genEntry('finance', 'underwriting', '承销'),
  genEntry('finance', 'amortization', '摊销'),
  genEntry('finance', 'quarterly earnings', '季度收益'),

  // ── Gaming ──────────────────────────────────────────────
  genEntry('gaming', 'cooldown', '冷却时间'),
  genEntry('gaming', 'loot', '战利品'),
  genEntry('gaming', 'DPS', '输出'),
  genEntry('gaming', 'buff', '增益'),
  genEntry('gaming', 'debuff', '减益'),
  genEntry('gaming', 'tutorial', '教程'),
  genEntry('gaming', 'patch notes', '更新公告'),

  // ── Academic ────────────────────────────────────────────
  genEntry('academic', 'methodology', '方法论'),
  genEntry('academic', 'hypothesis', '假设'),
  genEntry('academic', 'empirical', '实证的'),
  genEntry('academic', 'peer review', '同行评审'),
  genEntry('academic', 'systematic review', '系统综述'),
  genEntry('academic', 'qualitative', '定性的'),
  genEntry('academic', 'quantitative', '定量的'),
]

function genEntry(domain: string, source: string, target: string): GlossaryEntry {
  const now = Date.now()
  return {
    id: `${domain}-${source}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    source,
    target,
    domain,
    enabled: true,
    createdAt: now,
    updatedAt: now,
  }
}
