export type MetaRuleMetricKind = 'currency' | 'percent' | 'count' | 'ratio';

export interface MetaRuleMetricDef {
  id: string;
  label: string;
  category: MetaRuleMetricCategory;
  kind: MetaRuleMetricKind;
  info?: boolean;
}

export type MetaRuleMetricCategory =
  | 'Common'
  | 'Engagement & Messaging'
  | 'Other'
  | 'Website conversions (Meta pixel)'
  | 'Mobile app events'
  | 'Cost per mobile app event'
  | 'Offline conversions'
  | 'Cost per offline conversion';

export const META_RULE_METRIC_CATEGORIES: MetaRuleMetricCategory[] = [
  'Common',
  'Engagement & Messaging',
  'Other',
  'Website conversions (Meta pixel)',
  'Mobile app events',
  'Cost per mobile app event',
  'Offline conversions',
  'Cost per offline conversion',
];

export const META_RULE_METRICS: MetaRuleMetricDef[] = [
  // Common (top quick picks matching real Meta automated rules)
  { id: 'spent', label: 'Spent', category: 'Common', kind: 'currency' },
  { id: 'spent_today', label: 'Spent today', category: 'Common', kind: 'currency' },
  { id: 'yesterday_spent', label: 'Yesterday spent', category: 'Common', kind: 'currency' },
  {
    id: 'lifetime_impressions',
    label: 'Lifetime impressions',
    category: 'Common',
    kind: 'count',
    info: true,
  },
  { id: 'cost_per_result', label: 'Cost per result', category: 'Common', kind: 'currency' },
  { id: 'results', label: 'Results', category: 'Common', kind: 'count' },
  { id: 'frequency', label: 'Frequency', category: 'Common', kind: 'ratio' },
  { id: 'ctr', label: 'CTR', category: 'Common', kind: 'percent' },

  // Engagement & Messaging
  { id: 'unique_clicks', label: 'Unique clicks', category: 'Engagement & Messaging', kind: 'count' },
  { id: 'post_engagement', label: 'Post engagement', category: 'Engagement & Messaging', kind: 'count' },
  {
    id: 'cost_per_post_engagement',
    label: 'Cost per post engagement',
    category: 'Engagement & Messaging',
    kind: 'currency',
  },
  { id: 'video_views_3s', label: '3-second video views', category: 'Engagement & Messaging', kind: 'count' },
  {
    id: 'cost_per_video_view',
    label: 'Cost per video view',
    category: 'Engagement & Messaging',
    kind: 'currency',
  },
  { id: 'page_likes', label: 'Page likes', category: 'Engagement & Messaging', kind: 'count' },
  {
    id: 'offsite_engagements',
    label: 'Off-site engagements',
    category: 'Engagement & Messaging',
    kind: 'count',
  },
  { id: 'posts', label: 'Posts', category: 'Engagement & Messaging', kind: 'count' },
  { id: 'post_comments', label: 'Post comments', category: 'Engagement & Messaging', kind: 'count' },
  { id: 'post_reactions', label: 'Post reactions', category: 'Engagement & Messaging', kind: 'count' },
  { id: 'content_views', label: 'Content views', category: 'Engagement & Messaging', kind: 'count' },
  {
    id: 'clicks_to_play_video',
    label: 'Clicks to play video',
    category: 'Engagement & Messaging',
    kind: 'count',
  },
  { id: 'question_answers', label: 'Question answers', category: 'Engagement & Messaging', kind: 'count' },
  {
    id: 'new_messaging_connections',
    label: 'New messaging connections',
    category: 'Engagement & Messaging',
    kind: 'count',
  },
  {
    id: 'cost_per_new_messaging_connection',
    label: 'Cost per new messaging connection',
    category: 'Engagement & Messaging',
    kind: 'currency',
  },
  { id: 'messaging_replies', label: 'Messaging replies', category: 'Engagement & Messaging', kind: 'count' },
  {
    id: 'cost_per_messaging_reply',
    label: 'Cost per messaging reply',
    category: 'Engagement & Messaging',
    kind: 'currency',
  },

  // Other
  { id: 'cpc_link', label: 'CPC (Link)', category: 'Other', kind: 'currency' },
  { id: 'link_clicks', label: 'Link clicks', category: 'Other', kind: 'count' },
  { id: 'cpm', label: 'CPM', category: 'Other', kind: 'currency' },
  { id: 'ctr_link', label: 'CTR (Link)', category: 'Other', kind: 'percent' },
  { id: 'impressions', label: 'Impressions', category: 'Other', kind: 'count' },
  { id: 'reach', label: 'Reach', category: 'Other', kind: 'count' },
  { id: 'leads', label: 'Leads', category: 'Other', kind: 'count' },
  { id: 'actions', label: 'Actions', category: 'Other', kind: 'count' },
  { id: 'clicks', label: 'Clicks', category: 'Other', kind: 'count' },
  { id: 'cpa', label: 'CPA', category: 'Other', kind: 'currency' },

  // Website conversions (Meta pixel)
  {
    id: 'all_website_conversions',
    label: 'All website conversions (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'adds_of_payment_info_pixel',
    label: 'Adds of payment info (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'adds_to_cart_pixel',
    label: 'Adds to cart (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'adds_to_wishlist_pixel',
    label: 'Adds to wishlist (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'registrations_completed_pixel',
    label: 'Registrations completed (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'checkouts_initiated_pixel',
    label: 'Checkouts initiated (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'leads_pixel',
    label: 'Leads (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'purchases_pixel',
    label: 'Purchases (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'searches_pixel',
    label: 'Searches (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'count',
  },
  {
    id: 'cost_per_checkout_initiated_pixel',
    label: 'Cost per checkout initiated (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'currency',
  },
  {
    id: 'cost_per_lead_pixel',
    label: 'Cost per lead (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'currency',
  },
  {
    id: 'cost_per_purchase_pixel',
    label: 'Cost per purchase (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'currency',
  },
  {
    id: 'cost_per_search_pixel',
    label: 'Cost per search (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'currency',
  },
  {
    id: 'cost_per_content_view_pixel',
    label: 'Cost per content view (Meta pixel)',
    category: 'Website conversions (Meta pixel)',
    kind: 'currency',
  },

  // Mobile app events
  {
    id: 'all_in_app_events',
    label: 'All in-app events',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_achievements_unlocked',
    label: 'In-app achievements unlocked',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_sessions',
    label: 'In-app sessions',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_adds_of_payment_info',
    label: 'In-app adds of payment info',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_adds_to_cart',
    label: 'In-app adds to cart',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_levels_completed',
    label: 'In-app levels completed',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_purchases',
    label: 'In-app purchases',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_ratings_submitted',
    label: 'In-app ratings submitted',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_searches',
    label: 'In-app searches',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_credits_spent',
    label: 'In-app credits spent',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'in_app_tutorials_completed',
    label: 'In-app tutorials completed',
    category: 'Mobile app events',
    kind: 'count',
  },
  {
    id: 'other_in_app_actions',
    label: 'Other in-app actions',
    category: 'Mobile app events',
    kind: 'count',
  },

  // Cost per mobile app event
  {
    id: 'cost_per_in_app_achievement',
    label: 'Cost per in-app achievement unlocked',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_session',
    label: 'Cost per in-app session',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_add_payment_info',
    label: 'Cost per in-app add of payment info',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_add_to_cart',
    label: 'Cost per in-app add to cart',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_add_to_wishlist',
    label: 'Cost per in-app add to wishlist',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_registration',
    label: 'Cost per in-app registration completed',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_content_view',
    label: 'Cost per in-app content view',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_checkout_initiated',
    label: 'Cost per in-app checkout initiated',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_level_completed',
    label: 'Cost per in-app level completed',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_purchase',
    label: 'Cost per in-app purchase',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_rating_submitted',
    label: 'Cost per in-app rating submitted',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_search',
    label: 'Cost per in-app search',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_credit_spent',
    label: 'Cost per in-app credit spent',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },
  {
    id: 'cost_per_in_app_tutorial_completed',
    label: 'Cost per in-app tutorial completed',
    category: 'Cost per mobile app event',
    kind: 'currency',
  },

  // Offline conversions
  {
    id: 'all_offline_conversions',
    label: 'All offline conversions',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_adds_of_payment_info',
    label: 'Offline adds of payment info',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_adds_to_cart',
    label: 'Offline adds to cart',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_adds_to_wishlist',
    label: 'Offline adds to wishlist',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_registrations_completed',
    label: 'Offline registrations completed',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_checkouts_initiated',
    label: 'Offline checkouts initiated',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_leads',
    label: 'Offline leads',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'other_offline_conversions',
    label: 'Other offline conversions',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_purchases',
    label: 'Offline purchases',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_searches',
    label: 'Offline searches',
    category: 'Offline conversions',
    kind: 'count',
  },
  {
    id: 'offline_content_views',
    label: 'Offline content views',
    category: 'Offline conversions',
    kind: 'count',
  },

  // Cost per offline conversion
  {
    id: 'cost_per_offline_conversion',
    label: 'Cost per offline conversion',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_add_of_payment_info',
    label: 'Cost per offline add of payment info',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_add_to_cart',
    label: 'Cost per offline add to cart',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_registration',
    label: 'Cost per offline registration completed',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_checkout_initiated',
    label: 'Cost per offline checkout initiated',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_lead',
    label: 'Cost per offline lead',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_other_offline_conversion',
    label: 'Cost per other offline conversion',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_purchase',
    label: 'Cost per offline purchase',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
  {
    id: 'cost_per_offline_content_view',
    label: 'Cost per offline content view',
    category: 'Cost per offline conversion',
    kind: 'currency',
  },
];

const METRIC_MAP = new Map<string, MetaRuleMetricDef>(
  META_RULE_METRICS.map((m) => [m.id, m])
);

const LEGACY_METRIC_ALIASES: Record<string, string> = {
  amount_spent: 'spent',
};

export function normalizeRuleMetricId(rawId: string): string {
  const mapped = LEGACY_METRIC_ALIASES[rawId] ?? rawId;
  return METRIC_MAP.has(mapped) ? mapped : 'cost_per_result';
}

export function getRuleMetricMeta(id: string): MetaRuleMetricDef {
  return (
    METRIC_MAP.get(normalizeRuleMetricId(id)) ?? {
      id: 'cost_per_result',
      label: 'Cost per result',
      category: 'Common',
      kind: 'currency',
    }
  );
}
