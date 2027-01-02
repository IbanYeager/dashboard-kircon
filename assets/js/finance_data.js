/**
 * finance_data.js - Embedded Financial Dataset (REKAP LK toyota sd Nov 2026.xlsx)
 * Cabang Tunas Toyota Kiara Condong (#146)
 * NOTE: Sesuai instruksi manajemen, Diskon TIDAK DITAMPILKAN di dashboard.
 */
window.FINANCE_EPICOR_DATA = {
  "meta": {
    "title": "Finance & Profit Loss Executive Dashboard",
    "branch": "TR BANDUNG - KIARACONDONG (#146)",
    "year": "2026",
    "period": "Januari - November 2026",
    "source": "REKAP LK toyota sd Nov 2026.xlsx",
    "updatedAt": "2027-01-02T04:43:39.227Z"
  },
  "ytd": {
    "showroom": {
      "units": 769,
      "unitsBudget": 749,
      "sales": 272350262038,
      "salesBudget": 266537532547,
      "revenue": 272350262038,
      "revenueBudget": 266537532547,
      "cogs": -260080278970.51913,
      "gp": 12269983067.480856,
      "gpBudget": 9208579964,
      "opex": -1291162846.4594488,
      "opexBudget": -4170990189,
      "oi": 1370050786,
      "oe": -38506120,
      "pbt": 10978820221.021408,
      "pbtBudget": 6258106797,
      "ratioGp": 4.51,
      "ratioPbt": 4.03,
      "ratioOpex": -0.47,
      "ratioOi": 0.53,
      "tunasBenchmark": {
        "revenue": 6134266249031,
        "gpRatio": 3.75,
        "opexRatio": -2.84,
        "ebtRatio": 2.6
      }
    },
    "workshop": {
      "entries": 8201,
      "entriesBudget": 8233,
      "salesSvc": 4748092583,
      "salesPart": 3761323268,
      "salesMat": 1089492605,
      "salesOil": 2690579974,
      "sales": 13096338767,
      "salesBudget": 10497497337,
      "revenue": 13096338767,
      "revenueBudget": 10497497337,
      "cogs": -7994048264,
      "gp": 5102290503,
      "gpBudget": 4355223377,
      "opex": -6816768517.637696,
      "opexBudget": -1830252236,
      "oi": 1280571,
      "oe": -1310305,
      "pbt": 3001051587.5626545,
      "pbtBudget": 2560529804,
      "ratioGp": 38.96,
      "ratioPbt": 22.92,
      "ratioOpex": -52.05,
      "ratioOi": 0.01,
      "tunasBenchmark": {
        "revenue": 355490653753.16,
        "gpRatio": 40.39,
        "opexRatio": -16.99,
        "ebtRatio": 23.93
      }
    },
    "total": {
      "units": 769,
      "entries": 8201,
      "sales": 285446600805,
      "salesBudget": 277035029884,
      "revenue": 285446600805,
      "revenueBudget": 277035029884,
      "cogs": -268074327234.51913,
      "gp": 17372273570.480858,
      "gpBudget": 13563803341,
      "opex": -8107931364.097145,
      "opexBudget": -6001242426,
      "oi": 1371331357,
      "oe": -39816425,
      "pbt": 13979871808.584063,
      "pbtBudget": 8818636600,
      "ratioGp": 6.09,
      "ratioPbt": 4.9,
      "ratioOpex": -2.84,
      "ratioOi": 0.51,
      "tunasBenchmark": {
        "revenue": 6489756902784.16,
        "gpRatio": 5.76,
        "opexRatio": -3.61,
        "ebtRatio": 3.77
      },
      "fixedCost": 6233879387.552418,
      "absorptionRate": 81.85
    },
    "expenseDetails": {
      "salaries": {
        "label": "Salaries & Allowance",
        "actual": -4571587558,
        "budget": -2672333630
      },
      "maintenance": {
        "label": "Repair & Maintenance",
        "actual": -388538464,
        "budget": -366443514
      },
      "travelling": {
        "label": "Travelling",
        "actual": -34755782,
        "budget": -15037389
      },
      "stationeries": {
        "label": "Stationeries",
        "actual": -60536705,
        "budget": -66500391
      },
      "rent": {
        "label": "Rent",
        "actual": -89025925,
        "budget": -65870837
      },
      "communication": {
        "label": "Communication",
        "actual": -51494328,
        "budget": -66004106
      },
      "electricity": {
        "label": "Electricity & Water",
        "actual": -241083243,
        "budget": -238006462
      },
      "insurance": {
        "label": "Insurance",
        "actual": -42459470,
        "budget": -15319640
      },
      "recruitment": {
        "label": "Recruitment & Training",
        "actual": -10323750,
        "budget": -8775249
      },
      "legal_tax": {
        "label": "Legal & Tax",
        "actual": -95976428,
        "budget": -174097648
      },
      "depreciation": {
        "label": "Depreciation",
        "actual": -999946383,
        "budget": -988457360
      },
      "consultant": {
        "label": "Consultant",
        "actual": 0,
        "budget": -2516344
      },
      "doubtful": {
        "label": "Allowance for Doubtful",
        "actual": 85321656,
        "budget": 0
      },
      "advertising": {
        "label": "Advertising",
        "actual": -325507718,
        "budget": -90031273
      },
      "sales_expense": {
        "label": "Sales Expense",
        "actual": -535992806,
        "budget": -823435768
      },
      "office": {
        "label": "Office Expense",
        "actual": -468342716,
        "budget": -408412815
      },
      "lost": {
        "label": "Lost / Misc",
        "actual": 0,
        "budget": 0
      }
    }
  },
  "monthly": [
    {
      "month": "Jan",
      "monthName": "Januari",
      "code": "01",
      "showroom": {
        "units": 73,
        "unitsBudget": 76,
        "sales": 25948592324,
        "salesBudget": 25749340258,
        "revenue": 25948592324,
        "revenueBudget": 25749340258,
        "cogs": -24750579063,
        "gp": 1198013261,
        "gpBudget": 844620098,
        "opex": -58731073.78285135,
        "opexBudget": -417099019,
        "oi": 110330320,
        "oe": -2570789,
        "pbt": 1139282187.2171485,
        "pbtBudget": 548426740,
        "ratioGp": 4.62,
        "ratioPbt": 4.39,
        "ratioOpex": -0.23,
        "ratioOi": 0.36,
        "tunasBenchmark": {
          "revenue": 883071608574,
          "gpRatio": 2.74,
          "opexRatio": -2.11,
          "ebtRatio": 1.46
        }
      },
      "workshop": {
        "entries": 826,
        "entriesBudget": 833,
        "salesSvc": 486900552,
        "salesPart": 337522302,
        "salesMat": 80802306,
        "salesOil": 269244900,
        "sales": 1107875192,
        "salesBudget": 1061544675,
        "revenue": 1107875192,
        "revenueBudget": 1061544675,
        "cogs": -632613660,
        "gp": 475261532,
        "gpBudget": 440415846,
        "opex": -578252753.7193489,
        "opexBudget": -183025224,
        "oi": 60166,
        "oe": -118926,
        "pbt": 278774459.95726544,
        "pbtBudget": 260946490,
        "ratioGp": 42.9,
        "ratioPbt": 25.16,
        "ratioOpex": -52.19,
        "ratioOi": 0.01,
        "tunasBenchmark": {
          "revenue": 34055925498.66,
          "gpRatio": 41.24,
          "opexRatio": -17.59,
          "ebtRatio": 24.04
        }
      },
      "total": {
        "units": 73,
        "entries": 826,
        "sales": 27056467516,
        "salesBudget": 26810884933,
        "revenue": 27056467516,
        "revenueBudget": 26810884933,
        "cogs": -25383192723,
        "gp": 1673274793,
        "gpBudget": 1285035945,
        "opex": -636983827.5022002,
        "opexBudget": -600124243,
        "oi": 110390486,
        "oe": -2689715,
        "pbt": 1418056647.174414,
        "pbtBudget": 809373229,
        "ratioGp": 6.18,
        "ratioPbt": 5.24,
        "ratioOpex": -2.35,
        "ratioOi": 0.35,
        "tunasBenchmark": {
          "revenue": 917127534072.66,
          "gpRatio": 4.17,
          "opexRatio": -2.68,
          "ebtRatio": 2.3
        },
        "fixedCost": 478096755.1755128,
        "absorptionRate": 99.41
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -450831088,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -31503276,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -1536290,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -16381000,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -650000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -9875034,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -27886157,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -5757528,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": 0,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -16079777,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99581810,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 78695856,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -9541982,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -45655206,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -33394797,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Feb",
      "monthName": "Februari",
      "code": "02",
      "showroom": {
        "units": 77,
        "unitsBudget": 76,
        "sales": 22463614762,
        "salesBudget": 25932398911,
        "revenue": 22463614762,
        "revenueBudget": 25932398911,
        "cogs": -21454720265.467125,
        "gp": 1008894496.5328766,
        "gpBudget": 886060079,
        "opex": -117716083.59880415,
        "opexBudget": -417099019,
        "oi": 92303568,
        "oe": -2384263,
        "pbt": 891178412.9340725,
        "pbtBudget": 589866721,
        "ratioGp": 4.49,
        "ratioPbt": 3.97,
        "ratioOpex": -0.52,
        "ratioOi": 0.41,
        "tunasBenchmark": {
          "revenue": 607909275892,
          "gpRatio": 4.35,
          "opexRatio": -3.24,
          "ebtRatio": 2.06
        }
      },
      "workshop": {
        "entries": 795,
        "entriesBudget": 777,
        "salesSvc": 456609007,
        "salesPart": 356920108,
        "salesMat": 79124451,
        "salesOil": 249593756,
        "sales": 1090876602,
        "salesBudget": 990775029,
        "revenue": 1090876602,
        "revenueBudget": 990775029,
        "cogs": -644377766,
        "gp": 446498836,
        "gpBudget": 411054791,
        "opex": -645611790.7649151,
        "opexBudget": -183025224,
        "oi": 89059,
        "oe": -148230,
        "pbt": 294220283.95726544,
        "pbtBudget": 231585433,
        "ratioGp": 40.93,
        "ratioPbt": 26.97,
        "ratioOpex": -59.18,
        "ratioOi": 0.01,
        "tunasBenchmark": {
          "revenue": 34078669334.16,
          "gpRatio": 41.35,
          "opexRatio": -21.15,
          "ebtRatio": 20.74
        }
      },
      "total": {
        "units": 77,
        "entries": 795,
        "sales": 23554491364,
        "salesBudget": 26923173940,
        "revenue": 23554491364,
        "revenueBudget": 26923173940,
        "cogs": -22099098031.467125,
        "gp": 1455393332.5328765,
        "gpBudget": 1297114870,
        "opex": -763327874.3637192,
        "opexBudget": -600124243,
        "oi": 92392627,
        "oe": -2532493,
        "pbt": 1185398696.8913379,
        "pbtBudget": 821452154,
        "ratioGp": 6.18,
        "ratioPbt": 5.03,
        "ratioOpex": -3.24,
        "ratioOi": 0.39,
        "tunasBenchmark": {
          "revenue": 641987945226.16,
          "gpRatio": 6.32,
          "opexRatio": -4.19,
          "ebtRatio": 3.05
        },
        "fixedCost": 553649322.221256,
        "absorptionRate": 80.65
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -462030540,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -28465469,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -6328166,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -4877621,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -16590000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -5105464,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -25510948,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -4263539,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": 0,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -25743578,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99581810,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -13893271,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -81291927,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -62487554,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Mar",
      "monthName": "Maret",
      "code": "03",
      "showroom": {
        "units": 52,
        "unitsBudget": 61,
        "sales": 15946616468,
        "salesBudget": 30339205626,
        "revenue": 15946616468,
        "revenueBudget": 30339205626,
        "cogs": -15227918433.68034,
        "gp": 718698034.319661,
        "gpBudget": 1170585133,
        "opex": -125166255.37212132,
        "opexBudget": -417099019,
        "oi": 95608097,
        "oe": -3351714,
        "pbt": 593531778.9475397,
        "pbtBudget": 879303382,
        "ratioGp": 4.51,
        "ratioPbt": 3.72,
        "ratioOpex": -0.78,
        "ratioOi": 0.59,
        "tunasBenchmark": {
          "revenue": 467043296133,
          "gpRatio": 5.27,
          "opexRatio": -2.98,
          "ebtRatio": 5.97
        }
      },
      "workshop": {
        "entries": 882,
        "entriesBudget": 685,
        "salesSvc": 453703055,
        "salesPart": 396864428,
        "salesMat": 109703828,
        "salesOil": 236330630,
        "sales": 1161489599,
        "salesBudget": 872825621,
        "revenue": 1161489599,
        "revenueBudget": 872825621,
        "cogs": -705761723,
        "gp": 455727876,
        "gpBudget": 362119697,
        "opex": -685876369.8469301,
        "opexBudget": -183025224,
        "oi": 46809,
        "oe": -153327,
        "pbt": 254342663.95726544,
        "pbtBudget": 182650339,
        "ratioGp": 39.24,
        "ratioPbt": 21.9,
        "ratioOpex": -59.05,
        "ratioOi": 0,
        "tunasBenchmark": {
          "revenue": 35469976352.65,
          "gpRatio": 44.38,
          "opexRatio": -16.07,
          "ebtRatio": 29.24
        }
      },
      "total": {
        "units": 52,
        "entries": 882,
        "sales": 17108106067,
        "salesBudget": 31212031248,
        "revenue": 17108106067,
        "revenueBudget": 31212031248,
        "cogs": -15933680156.68034,
        "gp": 1174425910.3196611,
        "gpBudget": 1532704829,
        "opex": -811042625.2190515,
        "opexBudget": -600124243,
        "oi": 95654906,
        "oe": -3505041,
        "pbt": 847874442.9048052,
        "pbtBudget": 1061953721,
        "ratioGp": 6.86,
        "ratioPbt": 4.96,
        "ratioOpex": -4.74,
        "ratioOi": 0.55,
        "tunasBenchmark": {
          "revenue": 502513272485.65,
          "gpRatio": 8.03,
          "opexRatio": -3.91,
          "ebtRatio": 7.61
        },
        "fixedCost": 621744136.3321518,
        "absorptionRate": 73.3
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -469013506,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -38204925,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -1262000,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -1200500,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -8620000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -2441113,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -20476537,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -6081594,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": -3060000,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -6402578,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99848476,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": -928104,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -74702676,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -64560099,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -48541614,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Apr",
      "monthName": "April",
      "code": "04",
      "showroom": {
        "units": 72,
        "unitsBudget": 77,
        "sales": 26905333101,
        "salesBudget": 26317158305,
        "revenue": 26905333101,
        "revenueBudget": 26317158305,
        "cogs": -25415623438.602753,
        "gp": 1489709662.397249,
        "gpBudget": 898897828,
        "opex": -97010630.50163898,
        "opexBudget": -417099019,
        "oi": 104406589,
        "oe": -2254059,
        "pbt": 1392699031.89561,
        "pbtBudget": 604341672,
        "ratioGp": 5.54,
        "ratioPbt": 5.18,
        "ratioOpex": -0.36,
        "ratioOi": 0.39,
        "tunasBenchmark": {
          "revenue": 628088297082,
          "gpRatio": 4.98,
          "opexRatio": -2.65,
          "ebtRatio": 3.92
        }
      },
      "workshop": {
        "entries": 824,
        "entriesBudget": 851,
        "salesSvc": 495114089,
        "salesPart": 373594813,
        "salesMat": 109929093,
        "salesOil": 254317765,
        "sales": 1178720802,
        "salesBudget": 1085134556,
        "revenue": 1178720802,
        "revenueBudget": 1085134556,
        "cogs": -717756609,
        "gp": 460964193,
        "gpBudget": 450202865,
        "opex": -614530660.3354268,
        "opexBudget": -183025224,
        "oi": 4183,
        "oe": -123028,
        "pbt": 253919630.95726544,
        "pbtBudget": 270733509,
        "ratioGp": 39.11,
        "ratioPbt": 21.54,
        "ratioOpex": -52.14,
        "ratioOi": 0,
        "tunasBenchmark": {
          "revenue": 35952434921.68,
          "gpRatio": 40.95,
          "opexRatio": -18.31,
          "ebtRatio": 23.05
        }
      },
      "total": {
        "units": 72,
        "entries": 824,
        "sales": 28084053903,
        "salesBudget": 27402292862,
        "revenue": 28084053903,
        "revenueBudget": 27402292862,
        "cogs": -26133380047.602753,
        "gp": 1950673855.397249,
        "gpBudget": 1349100694,
        "opex": -711541290.8370658,
        "opexBudget": -600124243,
        "oi": 104410772,
        "oe": -2377088,
        "pbt": 1646618662.8528755,
        "pbtBudget": 875075180,
        "ratioGp": 6.95,
        "ratioPbt": 5.86,
        "ratioOpex": -2.53,
        "ratioOi": 0.37,
        "tunasBenchmark": {
          "revenue": 664040732003.68,
          "gpRatio": 6.93,
          "opexRatio": -3.5,
          "ebtRatio": 4.96
        },
        "fixedCost": 522261728.791154,
        "absorptionRate": 88.26
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -453883966,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -29921392,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -754000,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -3080300,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -8620000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -7365341,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -20715940,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -6020711,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": -1835000,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -7337078,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99715143,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 7553904,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -9216667,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -48669215,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -64948304,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Mei",
      "monthName": "Mei",
      "code": "05",
      "showroom": {
        "units": 65,
        "unitsBudget": 77,
        "sales": 18727733477,
        "salesBudget": 26317158305,
        "revenue": 18727733477,
        "revenueBudget": 26317158305,
        "cogs": -17904057857.541866,
        "gp": 823675619.458134,
        "gpBudget": 898897828,
        "opex": -136181011.22114983,
        "opexBudget": -417099019,
        "oi": 131952552,
        "oe": -16263611,
        "pbt": 687494608.2369843,
        "pbtBudget": 604341672,
        "ratioGp": 4.4,
        "ratioPbt": 3.67,
        "ratioOpex": -0.73,
        "ratioOi": 0.7,
        "tunasBenchmark": {
          "revenue": 549874646867,
          "gpRatio": 4.71,
          "opexRatio": -2.87,
          "ebtRatio": 3.19
        }
      },
      "workshop": {
        "entries": 781,
        "entriesBudget": 759,
        "salesSvc": 453854708,
        "salesPart": 365979706,
        "salesMat": 103608487,
        "salesOil": 235356710,
        "sales": 1086338814,
        "salesBudget": 967185148,
        "revenue": 1086338814,
        "revenueBudget": 967185148,
        "cogs": -693212365,
        "gp": 393126449,
        "gpBudget": 401267773,
        "opex": -700164956.4382772,
        "opexBudget": -183025224,
        "oi": 140891,
        "oe": 115869,
        "pbt": 255046499.95726544,
        "pbtBudget": 221798414,
        "ratioGp": 36.19,
        "ratioPbt": 23.48,
        "ratioOpex": -64.45,
        "ratioOi": 0.01,
        "tunasBenchmark": {
          "revenue": 34034837210.85,
          "gpRatio": 37.15,
          "opexRatio": -18.25,
          "ebtRatio": 19.25
        }
      },
      "total": {
        "units": 65,
        "entries": 781,
        "sales": 19814072291,
        "salesBudget": 27284343453,
        "revenue": 19814072291,
        "revenueBudget": 27284343453,
        "cogs": -18597270222.541866,
        "gp": 1216802068.4581342,
        "gpBudget": 1300165599,
        "opex": -836345967.659427,
        "opexBudget": -600124243,
        "oi": 132093443,
        "oe": -16147742,
        "pbt": 942541108.1942496,
        "pbtBudget": 826140086,
        "ratioGp": 6.14,
        "ratioPbt": 4.76,
        "ratioOpex": -4.22,
        "ratioOi": 0.66,
        "tunasBenchmark": {
          "revenue": 583909484077.85,
          "gpRatio": 6.6,
          "opexRatio": -3.77,
          "ebtRatio": 4.12
        },
        "fixedCost": 634866018.9480435,
        "absorptionRate": 61.92
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -442186561,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -33752345,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -2899000,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -8028125,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -8620000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -4741536,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -23769912,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -6020711,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": 0,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -8410078,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99372993,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -28827468,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -58838957,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -39807736,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Jun",
      "monthName": "Juni",
      "code": "06",
      "showroom": {
        "units": 89,
        "unitsBudget": 77,
        "sales": 28343488536,
        "salesBudget": 27611260507,
        "revenue": 28343488536,
        "revenueBudget": 27611260507,
        "cogs": -26938058120.830566,
        "gp": 1405430415.1694338,
        "gpBudget": 1031964059,
        "opex": -85796472.21704021,
        "opexBudget": -417099019,
        "oi": 143203828,
        "oe": -2196480,
        "pbt": 1319633942.9523935,
        "pbtBudget": 737407903,
        "ratioGp": 4.96,
        "ratioPbt": 4.66,
        "ratioOpex": -0.3,
        "ratioOi": 0.5,
        "tunasBenchmark": {
          "revenue": 542330861190,
          "gpRatio": 4.82,
          "opexRatio": -2.74,
          "ebtRatio": 3.49
        }
      },
      "workshop": {
        "entries": 813,
        "entriesBudget": 814,
        "salesSvc": 511212591,
        "salesPart": 361446187,
        "salesMat": 113239372,
        "salesOil": 292912820,
        "sales": 1259844942,
        "salesBudget": 1037954794,
        "revenue": 1259844942,
        "revenueBudget": 1037954794,
        "cogs": -711521867,
        "gp": 548323075,
        "gpBudget": 430628829,
        "opex": -594210436.409468,
        "opexBudget": -183025224,
        "oi": 159921,
        "oe": -183292,
        "pbt": 298382779.95726544,
        "pbtBudget": 251159471,
        "ratioGp": 43.52,
        "ratioPbt": 23.68,
        "ratioOpex": -47.17,
        "ratioOi": 0.01,
        "tunasBenchmark": {
          "revenue": 36365397010.81,
          "gpRatio": 41.38,
          "opexRatio": -14.34,
          "ebtRatio": 27.53
        }
      },
      "total": {
        "units": 89,
        "entries": 813,
        "sales": 29603333478,
        "salesBudget": 28649215300,
        "revenue": 29603333478,
        "revenueBudget": 28649215300,
        "cogs": -27649579987.830566,
        "gp": 1953753490.1694338,
        "gpBudget": 1462592887,
        "opex": -680006908.6265082,
        "opexBudget": -600124243,
        "oi": 143363749,
        "oe": -2379772,
        "pbt": 1618016722.909659,
        "pbtBudget": 988567374,
        "ratioGp": 6.6,
        "ratioPbt": 5.47,
        "ratioOpex": -2.3,
        "ratioOi": 0.48,
        "tunasBenchmark": {
          "revenue": 578696258200.81,
          "gpRatio": 7.11,
          "opexRatio": -3.47,
          "ebtRatio": 5
        },
        "fixedCost": 524416613.74177504,
        "absorptionRate": 104.56
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -440329807,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -20486172,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -1392500,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -4046400,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -8620000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -4931738,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -24303784,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -6020711,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": -1250000,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -4753460,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99335735,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -16800583,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -22124045,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -39123150,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Jul",
      "monthName": "Juli",
      "code": "07",
      "showroom": {
        "units": 76,
        "unitsBudget": 76,
        "sales": 24373653128,
        "salesBudget": 25984617443,
        "revenue": 24373653128,
        "revenueBudget": 25984617443,
        "cogs": -23322977810.263447,
        "gp": 1050675317.7365547,
        "gpBudget": 858778778,
        "opex": -171241478.35376155,
        "opexBudget": -417099019,
        "oi": 179215422,
        "oe": -1932057,
        "pbt": 879433839.3827932,
        "pbtBudget": 562585420,
        "ratioGp": 4.31,
        "ratioPbt": 3.61,
        "ratioOpex": -0.7,
        "ratioOi": 0.74
      },
      "workshop": {
        "entries": 829,
        "entriesBudget": 925,
        "salesSvc": 502543563,
        "salesPart": 373170453,
        "salesMat": 120572502,
        "salesOil": 305286412,
        "sales": 1247782013,
        "salesBudget": 1179494083,
        "revenue": 1247782013,
        "revenueBudget": 1179494083,
        "cogs": -743029043,
        "gp": 504752970,
        "gpBudget": 489350942,
        "opex": -558243609.615557,
        "opexBudget": -183025224,
        "oi": 49476,
        "oe": -172668,
        "pbt": 284432843.95726544,
        "pbtBudget": 309881584,
        "ratioGp": 40.45,
        "ratioPbt": 22.8,
        "ratioOpex": -44.74,
        "ratioOi": 0
      },
      "total": {
        "units": 76,
        "entries": 829,
        "sales": 25621435141,
        "salesBudget": 27164111526,
        "revenue": 25621435141,
        "revenueBudget": 27164111526,
        "cogs": -24066006853.263447,
        "gp": 1555428287.7365546,
        "gpBudget": 1348129720,
        "opex": -729485087.9693185,
        "opexBudget": -600124243,
        "oi": 179264898,
        "oe": -2104725,
        "pbt": 1163866683.3400586,
        "pbtBudget": 872467004,
        "ratioGp": 6.07,
        "ratioPbt": 4.54,
        "ratioOpex": -2.85,
        "ratioOi": 0.71,
        "fixedCost": 603984961.8243136,
        "absorptionRate": 83.57
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -462252439,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -35787130,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -10939580,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -3681500,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -8625925,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -4910553,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -23286093,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": 2713969,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": -780000,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -6779685,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -99335735,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -83936403,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -52337515,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -37696004,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Ags",
      "monthName": "Agustus",
      "code": "08",
      "showroom": {
        "units": 91,
        "unitsBudget": 76,
        "sales": 30464930771,
        "salesBudget": 25984617443,
        "revenue": 30464930771,
        "revenueBudget": 25984617443,
        "cogs": -29205319085.01007,
        "gp": 1259611685.9899294,
        "gpBudget": 858778778,
        "opex": -142393788.90735576,
        "opexBudget": -417099019,
        "oi": 144705120,
        "oe": -2958642,
        "pbt": 1117217897.0825737,
        "pbtBudget": 562585420,
        "ratioGp": 4.13,
        "ratioPbt": 3.67,
        "ratioOpex": -0.47,
        "ratioOi": 0.47,
        "tunasBenchmark": {
          "revenue": 640957001628,
          "gpRatio": 3.44,
          "opexRatio": -2.8,
          "ebtRatio": 2.42
        }
      },
      "workshop": {
        "entries": 808,
        "entriesBudget": 796,
        "salesSvc": 454963765,
        "salesPart": 371735325,
        "salesMat": 113925059,
        "salesOil": 276547863,
        "sales": 1170940160,
        "salesBudget": 1014364912,
        "revenue": 1170940160,
        "revenueBudget": 1014364912,
        "cogs": -726466633,
        "gp": 444473527,
        "gpBudget": 420841810,
        "opex": -661921431.9454913,
        "opexBudget": -183025224,
        "oi": 77808,
        "oe": -121549,
        "pbt": 293615745.95726544,
        "pbtBudget": 241372452,
        "ratioGp": 37.96,
        "ratioPbt": 25.08,
        "ratioOpex": -56.53,
        "ratioOi": 0.01,
        "tunasBenchmark": {
          "revenue": 33326663422.09,
          "gpRatio": 39.16,
          "opexRatio": -18.48,
          "ebtRatio": 21.3
        }
      },
      "total": {
        "units": 91,
        "entries": 808,
        "sales": 31635870931,
        "salesBudget": 26998982354,
        "revenue": 31635870931,
        "revenueBudget": 26998982354,
        "cogs": -29931785718.01007,
        "gp": 1704085212.9899294,
        "gpBudget": 1279620588,
        "opex": -804315220.8528471,
        "opexBudget": -600124243,
        "oi": 144782928,
        "oe": -3080190,
        "pbt": 1410833643.039839,
        "pbtBudget": 803957872,
        "ratioGp": 5.39,
        "ratioPbt": 4.46,
        "ratioOpex": -2.54,
        "ratioOi": 0.45,
        "tunasBenchmark": {
          "revenue": 674283665050.09,
          "gpRatio": 5.21,
          "opexRatio": -3.58,
          "ebtRatio": 3.36
        },
        "fixedCost": 582762656.3274952,
        "absorptionRate": 76.27
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -469601617,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -54820971,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -1643500,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -10312459,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -9560000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -4918534,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -21621680,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -6020711,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": -1218750,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -8030064,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -100630735,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -48527181,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -47542065,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -57689810,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Sep",
      "monthName": "September",
      "code": "09",
      "showroom": {
        "units": 87,
        "unitsBudget": 77,
        "sales": 32936270363,
        "salesBudget": 26317158305,
        "revenue": 32936270363,
        "revenueBudget": 26317158305,
        "cogs": -31594152509.56049,
        "gp": 1342117853.4395113,
        "gpBudget": 901218605,
        "opex": -112068803.56783524,
        "opexBudget": -417099019,
        "oi": 178770457,
        "oe": -2357306,
        "pbt": 1230049049.871676,
        "pbtBudget": 606662449,
        "ratioGp": 4.07,
        "ratioPbt": 3.73,
        "ratioOpex": -0.34,
        "ratioOi": 0.55,
        "tunasBenchmark": {
          "revenue": 659162346339,
          "gpRatio": 2.9,
          "opexRatio": -2.93,
          "ebtRatio": 1.7
        }
      },
      "workshop": {
        "entries": 836,
        "entriesBudget": 888,
        "salesSvc": 454433456,
        "salesPart": 472184709,
        "salesMat": 128153828,
        "salesOil": 284657867,
        "sales": 1301352570,
        "salesBudget": 1132314319,
        "revenue": 1301352570,
        "revenueBudget": 1132314319,
        "cogs": -835383707,
        "gp": 465968863,
        "gpBudget": 469776903,
        "opex": -564099949.3391725,
        "opexBudget": -183025224,
        "oi": 172835,
        "oe": -90591,
        "pbt": 263673031.95726544,
        "pbtBudget": 290307546,
        "ratioGp": 35.81,
        "ratioPbt": 20.26,
        "ratioOpex": -43.35,
        "ratioOi": 0.01,
        "tunasBenchmark": {
          "revenue": 37008553546.51,
          "gpRatio": 38.61,
          "opexRatio": -15.47,
          "ebtRatio": 23.56
        }
      },
      "total": {
        "units": 87,
        "entries": 836,
        "sales": 34237622933,
        "salesBudget": 27449472625,
        "revenue": 34237622933,
        "revenueBudget": 27449472625,
        "cogs": -32429536216.56049,
        "gp": 1808086716.4395113,
        "gpBudget": 1370995508,
        "opex": -676168752.9070077,
        "opexBudget": -600124243,
        "oi": 178943292,
        "oe": -2447897,
        "pbt": 1493722081.8289413,
        "pbtBudget": 896969995,
        "ratioGp": 5.28,
        "ratioPbt": 4.36,
        "ratioOpex": -1.97,
        "ratioOi": 0.53,
        "tunasBenchmark": {
          "revenue": 696170899885.51,
          "gpRatio": 4.79,
          "opexRatio": -3.59,
          "ebtRatio": 2.86
        },
        "fixedCost": 527292922.04071605,
        "absorptionRate": 88.37
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -454313984,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -61723174,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -3752516,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -5929500,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -10500000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -4763291,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -27414316,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": 2869,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": -2180000,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -6241064,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -101954502,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -21136582,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -65104165,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -43945119,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Okt",
      "monthName": "Oktober",
      "code": "10",
      "showroom": {
        "units": 87,
        "unitsBudget": 76,
        "sales": 25371567843,
        "salesBudget": 25984617443,
        "revenue": 25371567843,
        "revenueBudget": 25984617443,
        "cogs": -24286814938.713947,
        "gp": 1084752904.2860527,
        "gpBudget": 858778778,
        "opex": -119309561,
        "opexBudget": -417099019,
        "oi": 189554833,
        "oe": -2237199,
        "pbt": 965443343.2860527,
        "pbtBudget": 562585420,
        "ratioGp": 4.28,
        "ratioPbt": 3.81,
        "ratioOpex": -0.47,
        "ratioOi": 0.75,
        "tunasBenchmark": {
          "revenue": 626116010965,
          "gpRatio": 1.71,
          "opexRatio": -2.79,
          "ebtRatio": 0.86
        }
      },
      "workshop": {
        "entries": 807,
        "entriesBudget": 907,
        "salesSvc": 478757797,
        "salesPart": 351905237,
        "salesMat": 130433679,
        "salesOil": 286331251,
        "sales": 1188248252,
        "salesBudget": 1155904201,
        "revenue": 1188248252,
        "revenueBudget": 1155904201,
        "cogs": -746995612,
        "gp": 441252640,
        "gpBudget": 479563921,
        "opex": -661820114,
        "opexBudget": -183025224,
        "oi": 479423,
        "oe": -314564,
        "pbt": 289341635.95726544,
        "pbtBudget": 300094565,
        "ratioGp": 37.13,
        "ratioPbt": 24.35,
        "ratioOpex": -55.7,
        "ratioOi": 0.04,
        "tunasBenchmark": {
          "revenue": 36965994077.770004,
          "gpRatio": 38.48,
          "opexRatio": -15.43,
          "ebtRatio": 23.47
        }
      },
      "total": {
        "units": 87,
        "entries": 807,
        "sales": 26559816095,
        "salesBudget": 27140521644,
        "revenue": 26559816095,
        "revenueBudget": 27140521644,
        "cogs": -25033810550.713947,
        "gp": 1526005544.2860527,
        "gpBudget": 1338342701,
        "opex": -781129675,
        "opexBudget": -600124243,
        "oi": 190034256,
        "oe": -2551763,
        "pbt": 1254784979.243318,
        "pbtBudget": 862679985,
        "ratioGp": 5.75,
        "ratioPbt": 4.72,
        "ratioOpex": -2.94,
        "ratioOi": 0.72,
        "tunasBenchmark": {
          "revenue": 663082005042.77,
          "gpRatio": 3.76,
          "opexRatio": -3.49,
          "ebtRatio": 2.12
        },
        "fixedCost": 643818670,
        "absorptionRate": 68.54
      },
      "expensesBreakdown": {
        "salaries": {
          "label": "Salaries & Allowance",
          "actual": -467144049,
          "budget": -267233363
        },
        "maintenance": {
          "label": "Repair & Maintenance",
          "actual": -53873610,
          "budget": -36644351
        },
        "travelling": {
          "label": "Travelling",
          "actual": -4248230,
          "budget": -1503739
        },
        "stationeries": {
          "label": "Stationeries",
          "actual": -2999300,
          "budget": -6650039
        },
        "rent": {
          "label": "Rent",
          "actual": -8620000,
          "budget": -6587084
        },
        "communication": {
          "label": "Communication",
          "actual": -2441724,
          "budget": -6600411
        },
        "electricity": {
          "label": "Electricity & Water",
          "actual": -26097876,
          "budget": -23800646
        },
        "insurance": {
          "label": "Insurance",
          "actual": -4990802,
          "budget": -1531964
        },
        "recruitment": {
          "label": "Recruitment & Training",
          "actual": 0,
          "budget": -877525
        },
        "legal_tax": {
          "label": "Legal & Tax",
          "actual": -6199064,
          "budget": -17409765
        },
        "depreciation": {
          "label": "Depreciation",
          "actual": -100589445,
          "budget": -98845736
        },
        "consultant": {
          "label": "Consultant",
          "actual": 0,
          "budget": -251634
        },
        "doubtful": {
          "label": "Allowance for Doubtful",
          "actual": 0,
          "budget": 0
        },
        "advertising": {
          "label": "Advertising",
          "actual": -18924905,
          "budget": -9003127
        },
        "sales_expense": {
          "label": "Sales Expense",
          "actual": -49869615,
          "budget": -82343577
        },
        "office": {
          "label": "Office Expense",
          "actual": -40708628,
          "budget": -40841281
        },
        "lost": {
          "label": "Lost / Misc",
          "actual": 0,
          "budget": 0
        }
      }
    },
    {
      "month": "Nov",
      "monthName": "November",
      "code": "11",
      "showroom": {
        "units": 0,
        "cashUnits": 0,
        "creditUnits": 0,
        "cashPct": 0,
        "creditPct": 0,
        "oi": 0,
        "oe": 0,
        "sales": 20868461265,
        "revenue": 20868461265,
        "cogs": -19980057447.84855,
        "gp": 888403817.151453,
        "opex": -125547687.93689066,
        "pbt": 762856129.2145624,
        "ratioGp": 4.26,
        "ratioOpex": -0.6,
        "ratioPbt": 3.66
      },
      "workshop": {
        "entries": 0,
        "salesSvc": 0,
        "salesPart": 0,
        "salesMat": 0,
        "salesOil": 0,
        "oi": 0,
        "oe": 0,
        "sales": 1302869821,
        "revenue": 1302869821,
        "cogs": -836929279,
        "gp": 465940542,
        "opex": -552036445.2231092,
        "pbt": 235302010.99,
        "ratioGp": 35.76,
        "ratioOpex": -42.37,
        "ratioPbt": 18.06
      },
      "total": {
        "units": 0,
        "entries": 0,
        "cashUnits": 0,
        "creditUnits": 0,
        "cashPct": 0,
        "creditPct": 0,
        "oi": 0,
        "oe": 0,
        "sales": 22171331086,
        "revenue": 22171331086,
        "cogs": -20816986726.84855,
        "gp": 1354344359.151453,
        "opex": -677584133.1599998,
        "pbt": 998158140.2045624,
        "ratioGp": 6.11,
        "ratioOpex": -3.06,
        "ratioPbt": 4.5,
        "fixedCost": 540985602.15,
        "absorptionRate": 86.13
      },
      "models": {},
      "opexBreakdown": []
    }
  ]
};
