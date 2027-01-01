import {
  Circle,
  Document,
  G,
  Line,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from '@react-pdf/renderer';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import {
  SHEET_STYLE_MM as S,
  buildPracticeSheetBlueprint,
  mmToPt,
  type PracticeSheetBlueprint,
} from '@/utils/practiceSheetBlueprint';

const C = S.colors;
const BORDER_PT = mmToPt(S.grid.borderWidthMm);

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.paper,
    color: C.ink,
    fontFamily: S.fonts.body,
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  body: {
    flexDirection: 'column',
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: mmToPt(S.header.borderBottomMm),
    borderBottomColor: C.ink,
    paddingBottom: mmToPt(S.header.paddingBottomMm),
    marginBottom: mmToPt(S.header.marginBottomMm),
  },
  headerTitle: {
    fontFamily: S.fonts.heading,
    fontWeight: 700,
    fontSize: mmToPt(S.header.titleSizeMm),
    lineHeight: S.header.titleLineHeight,
    color: C.ink,
    maxWidth: S.header.titleMaxWidthPct,
    flexShrink: 1,
  },
  headerFields: {
    flexDirection: 'column',
    flexShrink: 0,
    gap: mmToPt(S.header.fieldsGapMm),
  },
  headerFieldGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: mmToPt(S.header.fieldRowHeightMm),
    gap: mmToPt(S.header.fieldGroupGapMm),
  },
  headerFieldLabel: {
    fontFamily: S.fonts.body,
    fontSize: mmToPt(S.header.labelSizeMm),
    lineHeight: S.header.labelLineHeight,
    color: C.muted,
    width: mmToPt(S.header.labelWidthMm),
    flexShrink: 0,
    textAlign: 'left',
  },
  headerLine: {
    width: mmToPt(S.header.lineWidthMm),
    borderBottomWidth: mmToPt(S.header.lineBorderBottomMm),
    borderBottomColor: C.border,
    marginBottom: mmToPt(S.header.lineOffsetBottomMm),
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: mmToPt(S.footer.borderTopMm),
    borderTopColor: C.lightBorder,
    paddingTop: mmToPt(S.footer.paddingTopMm),
  },
  footerText: {
    fontFamily: S.fonts.body,
    fontSize: mmToPt(S.footer.fontSizeMm),
    lineHeight: S.footer.lineHeight,
    color: C.subtle,
  },
  kanjiInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: mmToPt(S.entry.headerGapMm),
  },
  kanjiMetaColumn: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    gap: mmToPt(S.entry.metaGapMm),
  },
  meaningRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: mmToPt(S.entry.meaningMetaGapMm),
  },
  meaningText: {
    fontFamily: S.fonts.heading,
    fontWeight: 700,
    fontSize: mmToPt(S.entry.meaningSizeMm),
    lineHeight: S.entry.meaningLineHeight,
    color: C.ink,
    flexGrow: 1,
    flexShrink: 1,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: mmToPt(S.entry.labelDetailGapMm),
  },
  readingText: {
    fontFamily: S.fonts.body,
    fontWeight: 400,
    fontSize: mmToPt(S.entry.readingSizeMm),
    lineHeight: S.entry.readingLineHeight,
    color: C.muted,
  },
  strokeStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tableRow: {
    flexDirection: 'row',
  },
});

function PdfGuideLines({ guide }: { guide: PracticeSheetBlueprint['guide'] }) {
  if (guide.lines.length === 0 && guide.dots.length === 0) return null;

  return (
    <Svg
      viewBox="0 0 100 100"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
      }}
    >
      {guide.lines.length > 0 && (
        <G stroke={C.guide} strokeWidth={guide.strokeWidth}>
          {guide.lines.map((line, i) => (
            <Line
              key={`pdf-gl-${i}`}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
            />
          ))}
        </G>
      )}
      {guide.dots.length > 0 && (
        <G fill={C.guide}>
          {guide.dots.map((dot, i) => (
            <Circle key={`pdf-gd-${i}`} cx={dot.cx} cy={dot.cy} r={dot.r} />
          ))}
        </G>
      )}
    </Svg>
  );
}

interface PdfPracticeCellProps {
  sizePt: number;
  character: string;
  strokeData?: KanjiStrokeData | null;
  guide: PracticeSheetBlueprint['guide'];
  isModel: boolean;
  isTrace: boolean;
  useKleeFallbackFont: boolean;
}

function PdfPracticeCell({
  sizePt,
  character,
  strokeData,
  guide,
  isModel,
  isTrace,
  useKleeFallbackFont,
}: PdfPracticeCellProps) {
  const showKanjiVG = (isModel || isTrace) && Boolean(strokeData?.paths.length);
  const showFallbackText =
    (isModel || isTrace) && !strokeData?.paths.length && Boolean(character);
  const padPt = sizePt * S.grid.cellPadRatio;
  const innerPt = sizePt * (1 - S.grid.cellPadRatio * 2);

  return (
    <View
      style={{
        position: 'relative',
        width: sizePt,
        height: sizePt,
        backgroundColor: C.paper,
        borderColor: C.border,
        borderStyle: 'solid',
        borderTopWidth: 0,
        borderLeftWidth: 0,
        borderRightWidth: BORDER_PT,
        borderBottomWidth: BORDER_PT,
      }}
    >
      <PdfGuideLines guide={guide} />

      {showKanjiVG && strokeData && (
        <View
          style={{
            position: 'absolute',
            top: padPt,
            left: padPt,
            width: innerPt,
            height: innerPt,
          }}
        >
          <Svg viewBox="0 0 109 109" style={{ width: '100%', height: '100%' }}>
            <G
              fill="none"
              stroke={C.ink}
              strokeOpacity={isModel ? 1 : S.grid.traceOpacity}
              strokeWidth={S.grid.kanjiStrokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {strokeData.paths.map((s) => (
                <Path key={`${isModel ? 'm' : 't'}-${s.id}`} d={s.d} />
              ))}
            </G>
          </Svg>
        </View>
      )}

      {showFallbackText && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: sizePt,
            height: sizePt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: useKleeFallbackFont
                ? S.fonts.fallbackKanji
                : S.fonts.heading,
              fontSize: innerPt * S.grid.fallbackFontScale,
              lineHeight: 1,
              color: isModel ? C.ink : C.trace,
            }}
          >
            {character}
          </Text>
        </View>
      )}
    </View>
  );
}

export interface PracticeSheetPdfDocumentProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  kleeFallbackLoaded: boolean;
}

export function PracticeSheetPdfDocument({
  entries,
  options,
  strokesByChar,
  kleeFallbackLoaded,
}: PracticeSheetPdfDocumentProps) {
  const blueprint = buildPracticeSheetBlueprint(entries, options);
  const { metrics } = blueprint;
  const pageSize =
    options.paperSize === 'a4'
      ? 'A4'
      : options.paperSize === 'legal'
        ? 'LEGAL'
        : 'LETTER';

  const cellSizePt = mmToPt(metrics.cellSize);
  const headerBoxPt = mmToPt(metrics.headerKanjiBoxSize);
  const strokeBoxPt = mmToPt(metrics.strokeBoxSize);
  const strokeGapPt = mmToPt(metrics.strokeBoxGap);
  const tableWidthPt = cellSizePt * blueprint.boxesPerRow;

  return (
    <Document title={blueprint.title} author="Kanji Sheet">
      {blueprint.pages.map((page) => (
        <Page
          key={`pdf-page-${page.pageIndex}`}
          size={pageSize}
          style={[
            styles.page,
            {
              paddingTop: mmToPt(metrics.marginTop),
              paddingBottom: mmToPt(metrics.marginBottom),
              paddingHorizontal: mmToPt(metrics.marginX),
            },
          ]}
        >
          <View style={styles.body}>
            {page.isFirstPage && (
              <View style={styles.header}>
                <Text style={styles.headerTitle}>{blueprint.title}</Text>
                {blueprint.showNameDate && (
                  <View style={styles.headerFields}>
                    <View style={styles.headerFieldGroup}>
                      <Text style={styles.headerFieldLabel}>Name:</Text>
                      <View style={styles.headerLine} />
                    </View>
                    <View style={styles.headerFieldGroup}>
                      <Text style={styles.headerFieldLabel}>Date:</Text>
                      <View style={styles.headerLine} />
                    </View>
                  </View>
                )}
              </View>
            )}

            <View
              style={{ flexDirection: 'column', gap: mmToPt(metrics.blockGap) }}
            >
              {page.entries.map((item) => {
                const { entry } = item;
                const strokeData = strokesByChar[entry.character] ?? null;
                const hasStrokes = Boolean(strokeData?.paths.length);

                return (
                  <View
                    key={`pdf-entry-${entry.character}`}
                    wrap={false}
                    style={{
                      flexDirection: 'column',
                      gap: mmToPt(S.entry.sectionGapMm),
                    }}
                  >
                    <View style={styles.kanjiInfoRow}>
                      <View
                        style={{
                          width: headerBoxPt,
                          height: headerBoxPt,
                          padding: headerBoxPt * S.entry.headerKanjiPadRatio,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {hasStrokes && strokeData ? (
                          <Svg
                            viewBox="0 0 109 109"
                            style={{ width: '100%', height: '100%' }}
                          >
                            <G
                              fill="none"
                              stroke={C.ink}
                              strokeWidth={S.grid.kanjiStrokeWidth}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              {strokeData.paths.map((s) => (
                                <Path key={`pdf-hdr-${s.id}`} d={s.d} />
                              ))}
                            </G>
                          </Svg>
                        ) : (
                          <Text
                            style={{
                              fontFamily: kleeFallbackLoaded
                                ? S.fonts.fallbackKanji
                                : S.fonts.heading,
                              fontSize:
                                headerBoxPt *
                                (1 - S.entry.headerKanjiPadRatio * 2) *
                                S.grid.fallbackFontScale,
                              lineHeight: 1,
                              color: C.ink,
                            }}
                          >
                            {entry.character}
                          </Text>
                        )}
                      </View>

                      <View style={styles.kanjiMetaColumn}>
                        <View style={styles.meaningRow}>
                          <Text style={styles.meaningText}>
                            {item.meaningsText}
                          </Text>
                          <Text
                            style={[
                              styles.readingText,
                              { flexShrink: 0, textAlign: 'right' },
                            ]}
                          >
                            {item.metaText}
                          </Text>
                        </View>

                        {item.onyomiText && (
                          <View style={styles.detailRow}>
                            <Text style={[styles.readingText, { flexShrink: 0 }]}>
                              音
                            </Text>
                            <Text style={[styles.readingText, { flexShrink: 1 }]}>
                              {item.onyomiText}
                            </Text>
                          </View>
                        )}

                        {item.kunyomiText && (
                          <View style={styles.detailRow}>
                            <Text style={[styles.readingText, { flexShrink: 0 }]}>
                              訓
                            </Text>
                            <Text style={[styles.readingText, { flexShrink: 1 }]}>
                              {item.kunyomiText}
                            </Text>
                          </View>
                        )}

                        {item.exampleWordText && (
                          <View style={styles.detailRow}>
                            <Text style={[styles.readingText, { flexShrink: 0 }]}>
                              例
                            </Text>
                            <Text style={[styles.readingText, { flexShrink: 0 }]}>
                              {item.exampleWordText}
                            </Text>
                            {item.exampleMeaningText && (
                              <Text
                                style={[styles.readingText, { flexShrink: 1 }]}
                              >
                                {item.exampleMeaningText}
                              </Text>
                            )}
                          </View>
                        )}
                      </View>
                    </View>

                    {blueprint.showStrokeOrder && hasStrokes && strokeData && (
                      <View style={[styles.strokeStrip, { gap: strokeGapPt }]}>
                        {strokeData.paths.map((stroke, stepIdx) => (
                          <View
                            key={`pdf-step-${entry.character}-${stroke.id}`}
                            style={{
                              width: strokeBoxPt,
                              height: strokeBoxPt,
                              padding: strokeBoxPt * S.strokeStrip.padRatio,
                              backgroundColor: C.paper,
                              borderWidth: mmToPt(S.strokeStrip.borderWidthMm),
                              borderColor: C.lightBorder,
                              borderStyle: 'solid',
                            }}
                          >
                            <Svg
                              viewBox="0 0 109 109"
                              style={{ width: '100%', height: '100%' }}
                            >
                              <G
                                fill="none"
                                strokeWidth={S.strokeStrip.svgStrokeWidth}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                {strokeData.paths
                                  .slice(0, stepIdx + 1)
                                  .map((p, idx) => (
                                    <Path
                                      key={`pdf-sp-${p.id}`}
                                      d={p.d}
                                      stroke={
                                        idx === stepIdx ? C.vermilion : C.ink
                                      }
                                    />
                                  ))}
                              </G>
                            </Svg>
                          </View>
                        ))}
                      </View>
                    )}

                    <View
                      style={{
                        width: tableWidthPt + BORDER_PT,
                        borderTopWidth: BORDER_PT,
                        borderLeftWidth: BORDER_PT,
                        borderColor: C.border,
                        borderStyle: 'solid',
                      }}
                    >
                      {item.rows.map((row, rIdx) => (
                        <View
                          key={`pdf-row-${entry.character}-${rIdx}`}
                          style={styles.tableRow}
                        >
                          {row.map((cell) => (
                            <PdfPracticeCell
                              key={`pdf-${cell.key}`}
                              sizePt={cellSizePt}
                              character={entry.character}
                              strokeData={strokeData}
                              guide={blueprint.guide}
                              isModel={cell.isModel}
                              isTrace={cell.isTrace}
                              useKleeFallbackFont={kleeFallbackLoaded}
                            />
                          ))}
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.footer} fixed>
            <Text style={styles.footerText}>{blueprint.footerBrand}</Text>
            <Text style={styles.footerText}>{page.pageNumberLabel}</Text>
          </View>
        </Page>
      ))}
    </Document>
  );
}
