export interface EsaPaper {
  title: string;
  code: string;
  year: string;
  url: string;
}

export interface EsaSubject {
  id: string;
  name: string;
  color: string;
  papers: EsaPaper[];
}

export interface EsaSemester {
  key: string;
  label: string;
  subjects: EsaSubject[];
}

export const ESA_SOURCE_URL = "https://pes-esa.vercel.app/";
export const ESA_SOURCE_NAME = "PES-ESA";
export const ESA_AUTHOR = "Prince_Sutariya";
export const ESA_TOTAL_PAPERS = 39;
export const ESA_YEARS = ["2025", "2024", "2023"] as const;

/** Metadata snapshot from PES-ESA (https://pes-esa.vercel.app/). */
export const ESA_SEMESTERS: EsaSemester[] = [
  {
    "key": "sem1",
    "subjects": [
      {
        "id": "DS",
        "name": "Data Structures",
        "color": "#2563eb",
        "papers": [
          {
            "title": "Advanced Data Structures – Feb 2025",
            "code": "UE23CS642A",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/DS_Feb_2025_UE.pdf"
          },
          {
            "title": "Data Structures – OCT 2024",
            "code": "UQ23CA652A",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DS_OCT_2024.pdf"
          },
          {
            "title": "Data Structures – JAN 2023",
            "code": "UQ22CA652A",
            "year": "2023",
            "url": "https://pes-esa.vercel.app/DS_JAN_2023.pdf"
          },
          {
            "title": "Data Structures – Jan–May 2024",
            "code": "UQ23CA652A",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DS_Jan_May_2024.pdf"
          },
          {
            "title": "Data Structures – Jan–May 2024",
            "code": "UE17CS202",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DS_Jan_May_2024_UE.pdf"
          },
          {
            "title": "DSA – Jan–May 2024",
            "code": "UE22CS252AY",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DSA_Jan_May_2024.pdf"
          },
          {
            "title": "Advanced Data Structures – OCT 2024",
            "code": "UE23CS642A",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/ADS_OCT_2024.pdf"
          }
        ]
      },
      {
        "id": "PY",
        "name": "Programming with Python",
        "color": "#d97706",
        "papers": [
          {
            "title": "Programming with Python – OCT 2024",
            "code": "Python Programming",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/PP_OCT_2024.pdf"
          },
          {
            "title": "Python for Computational Problem Solving – Jan 2023",
            "code": "Computational Problem Solving",
            "year": "2023",
            "url": "https://pes-esa.vercel.app/PCPS_JAN_2023.pdf"
          },
          {
            "title": "Python CFCPS – Jan 2023",
            "code": "Computational Problem Solving",
            "year": "2023",
            "url": "https://pes-esa.vercel.app/PFCPS_JAN_2023.pdf"
          },
          {
            "title": "Python Programming – Jan–Feb 2025",
            "code": "Using Python",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/pp_2025_jan_feb.pdf"
          }
        ]
      },
      {
        "id": "DB",
        "name": "Databases and Applications",
        "color": "#059669",
        "papers": [
          {
            "title": "Databases and Applications – OCT 2024",
            "code": "Database Management",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DBA_OCT_2024.pdf"
          },
          {
            "title": "Databases and Applications – Jan–May 2024",
            "code": "Database Management",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DBA_Jan_May_2024.pdf"
          },
          {
            "title": "CFUP – Jan–May 2024",
            "code": "CFUP",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/CFUP_JAN_MAY_2024.pdf"
          }
        ]
      },
      {
        "id": "SE",
        "name": "Object Oriented Software Engineering",
        "color": "#7c3aed",
        "papers": [
          {
            "title": "OOSE – Feb 2025",
            "code": "UE23CS641A",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/OOS_E_feb_2025.pdf"
          },
          {
            "title": "OOSE – Sep 2023",
            "code": "Software Design",
            "year": "2023",
            "url": "https://pes-esa.vercel.app/OOS_E_Sep_2023.pdf"
          },
          {
            "title": "OOSE – Jan–May 2024",
            "code": "Software Design",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/OOS_E_Jan_May_2024.pdf"
          }
        ]
      },
      {
        "id": "OS",
        "name": "Operating System Design",
        "color": "#dc2626",
        "papers": [
          {
            "title": "Operating System Design – FEB 2025",
            "code": "OS Architecture",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/OSD_FEB_2025.pdf"
          },
          {
            "title": "Operating System Design – OCT 2024",
            "code": "OS Architecture",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/OSD_OCT_2024.pdf"
          },
          {
            "title": "Operating System Design – Jan–May 2024",
            "code": "OS Architecture",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/OSD_Jan_May_2024.pdf"
          }
        ]
      }
    ],
    "label": "Semester 1"
  },
  {
    "key": "sem2",
    "subjects": [
      {
        "id": "AAD",
        "name": "Algorithms Analysis and Design",
        "color": "#0891b2",
        "papers": [
          {
            "title": "AAD – Feb 2025",
            "code": "Algorithms Analysis and Design",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/AAD/FEB2025.pdf"
          },
          {
            "title": "AAD – Aug 2025",
            "code": "Algorithms Analysis and Design",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/AAD/AUG2025.pdf"
          },
          {
            "title": "AAD – Oct 2024",
            "code": "Algorithms Analysis and Design",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/AAD/OCT2024.pdf"
          },
          {
            "title": "AAD – Jan 2023",
            "code": "Algorithms Analysis and Design",
            "year": "2023",
            "url": "https://pes-esa.vercel.app/AAD/JAN2023.pdf"
          }
        ]
      },
      {
        "id": "DCN",
        "name": "Data Communication & Networking",
        "color": "#2563eb",
        "papers": [
          {
            "title": "DCN – Feb 2025",
            "code": "DCN",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/DCN/FEB2025.pdf"
          },
          {
            "title": "DCN – Aug 2025",
            "code": "DCN",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/DCN/AUG2025.pdf"
          },
          {
            "title": "DCN – Jan–May 2024",
            "code": "DCN",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DCN/JAN-MAY2024.pdf"
          },
          {
            "title": "DCN – Oct 2024",
            "code": "DCN",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/DCN/OCT2024.pdf"
          }
        ]
      },
      {
        "id": "AI",
        "name": "Artificial Intelligence & ML",
        "color": "#7c3aed",
        "papers": [
          {
            "title": "AIML – Feb 2025",
            "code": "AI & ML",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/AIML/FEB2025.pdf"
          },
          {
            "title": "AIML – Aug 2025",
            "code": "AI & ML",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/AIML/AUG2025.pdf"
          },
          {
            "title": "AIML – Oct 2024",
            "code": "AI & ML",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/AIML/OCT2024.pdf"
          }
        ]
      },
      {
        "id": "WAF",
        "name": "Web Application Frameworks – I",
        "color": "#db2777",
        "papers": [
          {
            "title": "WAF – Feb 2025",
            "code": "Web Application Frameworks – I",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/WAF/FEB2025.pdf"
          },
          {
            "title": "WAF – Aug 2025",
            "code": "Web Application Frameworks – I",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/WAF/AUG2025.pdf"
          },
          {
            "title": "WAF – Oct 2024",
            "code": "Web Application Frameworks – I",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/WAF/OCT2024.pdf"
          },
          {
            "title": "WAF – Jan 2023",
            "code": "Web Application Frameworks – I",
            "year": "2023",
            "url": "https://pes-esa.vercel.app/WAF/JAN2023.pdf"
          }
        ]
      }
    ],
    "label": "Semester 2"
  },
  {
    "key": "sem3",
    "subjects": [
      {
        "id": "JAVA",
        "name": "Java Programming",
        "color": "#ea580c",
        "papers": [
          {
            "title": "Java Programming – Feb 2025",
            "code": "Java Programming",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/JAVA/java_Feb_2025.pdf"
          },
          {
            "title": "Java Programming – Dec 2024",
            "code": "Java Programming",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/JAVA/java_Dec_2024.pdf"
          },
          {
            "title": "Java Programming – Jan–May 2024",
            "code": "Java Programming",
            "year": "2024",
            "url": "https://pes-esa.vercel.app/JAVA/java_%20Jan%20_May_2024.pdf"
          }
        ]
      },
      {
        "id": "WAF-II",
        "name": "Web Application Frameworks – II",
        "color": "#db2777",
        "papers": []
      },
      {
        "id": "NLP",
        "name": "Natural Language Processing",
        "color": "#7c3aed",
        "papers": [
          {
            "title": "NLP – Feb 2025",
            "code": "Natural Language Processing",
            "year": "2025",
            "url": "https://pes-esa.vercel.app/NLP/NLP_%20Feb_2025.pdf"
          }
        ]
      },
      {
        "id": "DL",
        "name": "Deep Learning",
        "color": "#0891b2",
        "papers": []
      }
    ],
    "label": "Semester 3"
  },
  {
    "key": "sem4",
    "label": "Semester 4",
    "subjects": []
  }
];
