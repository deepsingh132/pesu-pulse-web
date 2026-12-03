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
