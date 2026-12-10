/**
 * Which package a function comes from (D53).
 *
 * Students run the same code in RStudio, where a function from a package works only
 * after `library()`. The trainer has every function loaded at once, so without a
 * label nothing tells `if_else()` (dplyr) from `ifelse()` (base R). Anything not
 * listed here is base R, as long as the trainer itself provides it.
 */

const PACKAGES = {
  // tibble() lives in the tibble package; library(dplyr) makes it available, and
  // that is what a student types.
  dplyr: ['filter', 'select', 'mutate', 'transmute', 'arrange', 'desc', 'group_by', 'ungroup',
    'summarise', 'summarize', 'count', 'n', 'slice', 'distinct', 'rename', 'pull', 'if_else',
    'case_when', 'left_join', 'right_join', 'inner_join', 'full_join', 'semi_join', 'anti_join',
    'tibble', 'na_if', 'lead', 'lag', 'slice_max', 'slice_min'],
  tidyr: ['pivot_wider', 'pivot_longer', 'drop_na', 'replace_na', 'complete'],
  stringr: ['str_length', 'str_detect', 'str_subset', 'str_which', 'str_count', 'str_extract',
    'str_extract_all', 'str_replace', 'str_replace_all', 'str_remove', 'str_remove_all', 'str_split', 'str_sub', 'str_to_upper',
    'str_to_lower', 'str_to_title', 'str_trim', 'str_squish', 'str_c', 'str_starts', 'str_ends',
    'str_pad', 'fixed', 'coll'],
  ggplot2: ['ggplot', 'aes', 'geom_col', 'geom_bar', 'geom_text', 'labs', 'ggtitle', 'xlab', 'ylab',
    'coord_flip', 'theme', 'theme_bw', 'theme_classic', 'theme_gray', 'theme_grey', 'theme_light',
    'theme_minimal', 'position_dodge', 'position_stack', 'position_fill', 'layer_data',
    // Not drawn by the trainer yet (D63), but they are ggplot2's all the same.
    'geom_histogram', 'geom_point', 'geom_boxplot', 'geom_line', 'geom_density', 'geom_smooth', 'facet_wrap', 'facet_grid',
    'geom_label', 'scale_y_continuous', 'scale_x_continuous', 'scale_fill_manual', 'scale_fill_brewer',
    'scale_colour_manual', 'scale_color_manual', 'xlim', 'ylim', 'scale_x_discrete', 'scale_y_discrete', 'ggsave', 'after_stat',
    'element_text', 'element_blank', 'element_line', 'element_rect', 'geom_violin'],
  udpipe: ['udpipe'],
  quanteda: ['tokens', 'tokens_tolower', 'tokens_keep', 'tokens_remove', 'dfm', 'ndoc'],
  'quanteda.textstats': ['textstat_keyness'],
  forcats: ['fct_reorder', 'fct_infreq', 'fct_rev', 'fct_inorder', 'fct_relevel'],
};

const OF = new Map(Object.entries(PACKAGES).flatMap(([pkg, names]) => names.map((n) => [n, pkg])));

/** The package of a function the trainer provides: a name like "dplyr", or "base". */
export const packageOf = (name) => OF.get(name) || 'base';

/** The packages in the order a course meets them, for lists that name several. */
export const PACKAGE_ORDER = Object.keys(PACKAGES);

/** Every function listed with a package, for the check that each one exists. */
export const PACKAGED = [...OF.keys()];
