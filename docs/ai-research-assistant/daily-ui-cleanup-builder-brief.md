# Компактный owner Daily — готовое задание билдеру

12 ноября2026. По запросу владельца подготовлено следующее задание на реализацию и узкое рабочее применение [плана ресёрчера](daily-ui-cleanup-plan.md). Этот текст предназначен для ручной передачи владельцем; ещё не отправлен/не выполнялся. Сам research plan ранее давал только подготовку кандидата; **в данном задании после проверки включено применение UI-среза**, без Refresh/AI-вызова. Центр приложение не реализует.

## Цель и изменения

Сохранить существующую сетку/порядок/фильтры Daily и убрать служебный шум. Сначала AGENTS.md, свежий checkpoint, полный план и implementation-report. Последняя recordedbasePlRZzBeEypwIirzOed_dq — ориентир, перед применением actualtarget проверить заново.

1. В owner mode убрать целиком DailyAiOverview: заголовок/инструкции/историю-select/стоимость/день-язык/general summary/highlightlist/no-priorday. Не переносить панель в другое раскрытие. Убрать ownerRefreshDetails и deadSeeDetails; loading/error/retained/stale/unknown состояния — короткой условной подписью у существующего Refresh по матрице плана. Обычно эта область пустая, не новая панель.
2. Один displayedReview из default selected completed/known-cost/result/snapshot, не latestfailed/history[0]. Тот же объект для точки/направления/thesis/details/POI/source anchors. Точка6pxvar(--foreground) в trailing-group справа,10pxперед+/−, безотдельнойкнопки/tabstop, сдоступнымименемAIpriority. Только selectedresult.highlights, неallinteresting; filters не добирают shortlistдо3.
3. Первым в expanded card жирно **Long/Short/Unclear** из AIup/down/unclear, затем исходный thesis полностью. LiteralEnglishlabels вRUEN по просьбе владельца. Не братьH4bias/cross/legacyverdict. Нетsavedentry/host — короткая недоступность, безвыдуманногоUnclear/точки/пустогоAI details.
4. Снять ownerDailySmaCross/самостоятельныйDailySma/H4D1bias/lastRefresh/Details/20closes/legacy disclosures. Коллекторы/вычисления/SMA-D1/modelinput/API/history/старыеdataиsharedcomponentsзаэтойветкойнеудалять. Оставить AI details с непустыми sections: аргументы/противоречия/риски/POI/пересмотр/изменение/limitations/sources. Дата frozenasOf внутри details, неreload/correctiontime. Непустые savedtheses/ограничения не переписывать/не переводить черезAPI. Источники/rawfacts остаются в глубинеAI details сexactlinks/focus.
5. Календарь/reminders/Context/Journal/поиск/assetfilters/ExpandAll/guestpublic сохранить. Недоступность данных/старый retainedAI не скрывать и не выдавать за новое мнение; использовать короткие состояния плана. Никаких новых меню/history pages/redesign/шрифтов/dependencies/универсальныхpresentationframeworks.

## Проверка

На exact saved copy run7dcad5c0-1c73-471a-994f-b68d5cd04797:17cards, **ровно3точки USDJPY/AUDUSD/GBPUSD**; EURUSD/NZDUSD interestingбезточек. USDJPYLong/AUDUSDGBPUSDShort/XAUUSDUnclear, также syntheticAI≠SMAbias. Все17directions/theses/source/POI/history semantic hashes прежние. Нетglobaloverview/ownerRefreshDetails/duplicateDetails/SMApanels/Cross/cost/launchlanguage/highlightlist/no-priorday/deadSeeDetails.

Scopedrender/types/lint и одна необходимая packagingbuild. Один законченный isolated verifiedguarded55432 GET-onlyexact-datapreview: desktop/320–390px/RUEN/lightdark/keyboardfocus/dotaccessible/citationcurrentprior/ExpandAll/filters/reload, безoverflow/doubletoggle/newcalls. Покрыть loading/empty/firstAI/retainedrunningfailedreaderror/unknown/staleday/newdataoldAI/allinsufficient/0highlights. Бекендsuite/новыйобщийаудитнеповторять; модель/provider/RefreshPOST0. WorkingownerTab/sessionнеизменять, CUArestrictionнеобходить; productionvsisolated evidenceразделять.

## Применение и результат

Довести узкий проверенный UIdelta до рабочей версии localhost3000: actualruntime/build/jobs/manifests/drift/mutablebindings проверить, активную работу не прерывать, предыдущий fullruntime/env/sessions/canonicalprovider/publicpointer сохранить, dirtycheckoutнеразворачивать. Нужный штатный safe restart входит в задание. Не менять/откатыватьDB/results/history/ledger. Подтвердитьactualservedbuild/manifest иGET-onlyDaily/ownerguestзащиту/Home/Journal. Уже сохранённый ответ должен появиться в новой компоновке после обычногоreload, безRefresh/перегенерации.

Обновить implementation-report/checkpoint: removed/kept/changed, actualbuild/runtime/time, exact UI delta/manifests/recovery/screenshots/checks/ограничения, сохранностьsaveddata и0новыхплатныхвызовов. Если реальный блокер мешает safe application — назвать его конкретно, не менятьscope/guardsи неимитироватьapplied.

Границы: ожидаемо4UIфайла+scopedtests/docs/evidence. Backend/API/model/prompt/validator/ledger/budget/readers/polling/acquisition/SMA-D1/POI/data scopes/историю не менять. БезреальныхAI/provider/web/Refresh/перевода/upload/миграции/schedules/Git. Researchplanисторическинеразрешалcutover; данный implementation/application prompt после передачи владельцем задаёт этот следующий bounded шаг, не новую general deployment authority.
