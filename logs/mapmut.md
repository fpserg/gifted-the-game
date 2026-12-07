| # | Case | Result | Detail |
|---|---|---|---|
| 1 | positive: canonical files | OK | exit 0; PASS RU layer 1 (diagnostic: only the two #95 labels, exactly): ordinary RU gate FAILS on exactly 2 #95 label message(s): «Посмотреть игровой стол» 1×, «Вернуться к выбору» 1× |
| 2 | PI case 1: last entry removed (canonical file) | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#30:303530f1abe0 missing \| map: 16 entries instead of 17 |
| 3 | PI case 2: first entry duplicated (canonical file) | OK | exit 1; FAIL assertion map: 2 error(s): map: ID B0-ui#15:525b63e9c8c8 appears 2× (duplicate) \| map: 18 entries instead of 17 |
| 4 | removal 1/17 B0-ui#15 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#15:525b63e9c8c8 missing \| map: 16 entries instead of 17 |
| 5 | removal 2/17 B0-ui#16 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#16:6bdd238d1052 missing \| map: 16 entries instead of 17 |
| 6 | removal 3/17 B0-ui#38 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#38:f34323b6212e missing \| map: 16 entries instead of 17 |
| 7 | removal 4/17 B0-ui#39 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#39:8dea06e99a47 missing \| map: 16 entries instead of 17 |
| 8 | removal 5/17 B0-ui#40 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#40:c784d2499722 missing \| map: 16 entries instead of 17 |
| 9 | removal 6/17 B0-ui#41 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#41:043ec121c58e missing \| map: 16 entries instead of 17 |
| 10 | removal 7/17 B0-ui#46 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#46:5cf726d130de missing \| map: 16 entries instead of 17 |
| 11 | removal 8/17 check-ru-preservation-L2#1 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#1:4a740902e8ac missing \| map: 16 entries instead of 17 |
| 12 | removal 9/17 check-ru-preservation-L2#9 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#9:6c5b5ce5a66e missing \| map: 16 entries instead of 17 |
| 13 | removal 10/17 check-ru-preservation-L2#19 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#19:eed57aa71fb9 missing \| map: 16 entries instead of 17 |
| 14 | removal 11/17 check-ru-preservation-L2#21 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#21:2441173be504 missing \| map: 16 entries instead of 17 |
| 15 | removal 12/17 check-ru-preservation-L2#25 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#25:948fe5441872 missing \| map: 16 entries instead of 17 |
| 16 | removal 13/17 check-ru-preservation-L2#26 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#26:47754abf4d39 missing \| map: 16 entries instead of 17 |
| 17 | removal 14/17 check-ru-preservation-L2#27 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#27:355b2c84d8f8 missing \| map: 16 entries instead of 17 |
| 18 | removal 15/17 check-ru-preservation-L2#28 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#28:64331c08fbd5 missing \| map: 16 entries instead of 17 |
| 19 | removal 16/17 check-ru-preservation-L2#29 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#29:fb93d7a6324d missing \| map: 16 entries instead of 17 |
| 20 | removal 17/17 check-ru-preservation-L2#30 | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#30:303530f1abe0 missing \| map: 16 entries instead of 17 |
| 21 | count-preserving duplicate: #2 → copy of #1 | OK | exit 1; FAIL assertion map: 2 error(s): map: ID B0-ui#15:525b63e9c8c8 appears 2× (duplicate) \| map: expected assertion B0-ui#16:6bdd238d1052 missing |
| 22 | count-preserving duplicate: #1 → copy of #7 | OK | exit 1; FAIL assertion map: 2 error(s): map: ID B0-ui#46:5cf726d130de appears 2× (duplicate) \| map: expected assertion B0-ui#15:525b63e9c8c8 missing |
| 23 | count-preserving duplicate: #17 → copy of #8 | OK | exit 1; FAIL assertion map: 2 error(s): map: ID check-ru-preservation-L2#1:4a740902e8ac appears 2× (duplicate) \| map: expected assertion check-ru-preservation-L2#30:303530f1abe0 missing |
| 24 | count-preserving duplicate: #15 → copy of #14 | OK | exit 1; FAIL assertion map: 2 error(s): map: ID check-ru-preservation-L2#27:355b2c84d8f8 appears 2× (duplicate) \| map: expected assertion check-ru-preservation-L2#28:64331c08fbd5 missing |
| 25 | count-preserving duplicate: #9 → copy of #17 | OK | exit 1; FAIL assertion map: 2 error(s): map: ID check-ru-preservation-L2#30:303530f1abe0 appears 2× (duplicate) \| map: expected assertion check-ru-preservation-L2#9:6c5b5ce5a66e missing |
| 26 | count-preserving duplicate: #13 → copy of #3 | OK | exit 1; FAIL assertion map: 2 error(s): map: ID B0-ui#38:f34323b6212e appears 2× (duplicate) \| map: expected assertion check-ru-preservation-L2#26:47754abf4d39 missing |
| 27 | substitution #1 by unrelated B0-ui#17 (consistent metadata) | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#15:525b63e9c8c8 missing \| map: ID B0-ui#17:3e25f7533e9e is not one of the 17 expected assertions (a valid but unrelated ledger entry) |
| 28 | substitution #1 by unrelated B0-ui#23 (consistent metadata) | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#15:525b63e9c8c8 missing \| map: ID B0-ui#23:4b14139b1f14 is not one of the 17 expected assertions (a valid but unrelated ledger entry) |
| 29 | substitution #9 by unrelated check-ru-preservation-L2#10 (consistent metadata) | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#9:6c5b5ce5a66e missing \| map: ID check-ru-preservation-L2#10:5ba37f925323 is not one of the 17 expected assertions (a valid but unrelated ledger entr |
| 30 | substitution #9 by unrelated check-ru-preservation-L2#20 (consistent metadata) | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion check-ru-preservation-L2#9:6c5b5ce5a66e missing \| map: ID check-ru-preservation-L2#20:2a7c15c17b09 is not one of the 17 expected assertions (a valid but unrelated ledger entr |
| 31 | substitution by a forged hash suffix (B0-ui#39:000…) | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#39:8dea06e99a47 missing \| map: ID B0-ui#39:000000000000 is not one of the 17 expected assertions (unknown to the ledger) |
| 32 | B0 steps swapped between #15 and #16 (counts kept) | OK | exit 1; FAIL assertion map: 2 error(s): B0-ui#15:525b63e9c8c8: raw steps differ from the fixture evidence \| B0-ui#16:6bdd238d1052: raw steps differ from the fixture evidence |
| 33 | RU steps swapped between #25 and #26 (counts kept) | OK | exit 1; FAIL assertion map: 2 error(s): check-ru-preservation-L2#25:948fe5441872: raw steps differ from the fixture evidence \| check-ru-preservation-L2#26:47754abf4d39: raw steps differ from the fixture evidence |
| 34 | RU #27: one step replaced by an unrelated step (count kept) | OK | exit 1; FAIL assertion map: 1 error(s): check-ru-preservation-L2#27:355b2c84d8f8: raw steps differ from the fixture evidence |
| 35 | RU #1: wildcard replaced by a single step | OK | exit 1; FAIL assertion map: 1 error(s): check-ru-preservation-L2#1:4a740902e8ac: raw steps differ from the fixture evidence |
| 36 | RU #1: rawDiffCount 121 | OK | exit 1; FAIL assertion map: 1 error(s): check-ru-preservation-L2#1:4a740902e8ac: rawDiffCount 121 instead of 122 |
| 37 | B0 #46: rawDiffCount 2 | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#46:5cf726d130de: rawDiffCount 2 instead of 3 |
| 38 | B0 #46: rawDiffCount as string "3" | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#46:5cf726d130de: rawDiffCount 3 instead of 3 |
| 39 | wrong field | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#40:c784d2499722: field #board.textContent instead of #board.innerHTML |
| 40 | field missing | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#40:c784d2499722: field undefined instead of #board.innerHTML |
| 41 | wrong ledgerStatus | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#41:043ec121c58e: ledgerStatus KEEP instead of MOVE-S |
| 42 | wrong ledgerTarget | OK | exit 1; FAIL assertion map: 1 error(s): check-ru-preservation-L2#19:eed57aa71fb9: ledgerTarget differs |
| 43 | wrong assertion text | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#38:f34323b6212e: assertion text differs |
| 44 | wrong kind | OK | exit 1; FAIL assertion map: 1 error(s): check-ru-preservation-L2#25:948fe5441872: kind B0 instead of RU |
| 45 | current check of the other kind | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#16:6bdd238d1052: current check is not the B0 current mode |
| 46 | historical check empty | OK | exit 1; FAIL assertion map: 1 error(s): check-ru-preservation-L2#26:47754abf4d39: historical check is not the RU historical mode |
| 47 | ID case changed | OK | exit 1; FAIL assertion map: 2 error(s): map: expected assertion B0-ui#15:525b63e9c8c8 missing \| map: ID b0-ui#15:525b63e9c8c8 is not one of the 17 expected assertions (unknown to the ledger) |
| 48 | map kind changed | OK | exit 1; FAIL assertion map: 1 error(s): map kind is not gifted-status-mapping-assertion-map |
| 49 | entries is an object | OK | exit 1; FAIL assertion map: 1 error(s): map entries missing or empty |
| 50 | ledger+map: #15 MOVE-S→KEEP consistently | OK | exit 1; FAIL assertion map: 3 error(s): B0-ui#15:525b63e9c8c8: ledger entry (status/target/assertion) differs from the expected historical assertion \| B0-ui#15:525b63e9c8c8: ledger entry differs from the ledger rebuilt from UI_HIST \| B0-u |
| 51 | ledger+map: RU target changed consistently | OK | exit 1; FAIL assertion map: 3 error(s): check-ru-preservation-L2#19:eed57aa71fb9: ledger entry (status/target/assertion) differs from the expected historical assertion \| check-ru-preservation-L2#19:eed57aa71fb9: ledger entry differs from  |
| 52 | ledger: entry of the 17 deleted | OK | exit 1; FAIL assertion map: 1 error(s): B0-ui#39:8dea06e99a47: not in the ledger |
| 53 | ledger: duplicated ID of the 17 | OK | exit 1; FAIL assertion map: 1 error(s): ledger: ID check-ru-preservation-L2#28:64331c08fbd5 appears 2× |
| 54 | ledger: summary REPLACE 1 | OK | exit 1; FAIL assertion map: 1 error(s): ledger has REPLACE/RETIRE |
| 55 | ledger+map: entry REPLACE consistently | OK | exit 1; FAIL assertion map: 4 error(s): B0-ui#38:f34323b6212e: ledger entry (status/target/assertion) differs from the expected historical assertion \| B0-ui#38:f34323b6212e: ledger entry differs from the ledger rebuilt from UI_HIST \| B0-u |
| 56 | map file missing | OK | exit 1; FAIL assertion map: 1 error(s): status-mapping-assertion-map.json: missing |
| 57 | map file not JSON | OK | exit 1; FAIL assertion map: 1 error(s): status-mapping-assertion-map.json: not JSON |
| 58 | map file empty | OK | exit 1; FAIL assertion map: 1 error(s): status-mapping-assertion-map.json: not JSON |
| 59 | map JSON null | OK | exit 1; PASS RU layer 1 (diagnostic: only the two #95 labels, exactly): ordinary RU gate FAILS on exactly 2 #95 label message(s): «Посмотреть игровой стол» 1×, «Вернуться к выбору» 1× |
| 60 | ledger file missing | OK | exit 1; FAIL assertion map: 1 error(s): assertion-ledger.json: missing |
| 61 | ledger file not JSON | OK | exit 1; FAIL assertion map: 1 error(s): assertion-ledger.json: not JSON |
| 62 | ledger without entries | OK | exit 1; FAIL assertion map: 1 error(s): ledger missing or malformed |
| 63 | INFO: extra property on an entry (expected accepted) | OK | exit 0; PASS RU layer 1 (diagnostic: only the two #95 labels, exactly): ordinary RU gate FAILS on exactly 2 #95 label message(s): «Посмотреть игровой стол» 1×, «Вернуться к выбору» 1× |
restored: map true ledger true; 63 cases, wrong 0
