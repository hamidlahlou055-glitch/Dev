
import { GoogleGenAI, Type } from "@google/genai";
import { WeeklyHomework } from "../types";

export const refineHomeworkWithAI = async (data: WeeklyHomework): Promise<WeeklyHomework> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    RÔLE : Correcteur de précision pour l'école GSB.
    
    CONSIGNE CRITIQUE : 
    - REPRENDS EXACTEMENT le texte saisi par l'utilisateur pour chaque champ.
    - NE REFORMULE PAS, NE CHANGE PAS LES MOTS.
    - CHAQUE PARAGRAPHE DOIT IMPÉRATIVEMENT COMMENCER PAR UNE MAJUSCULE.
    - Corrige uniquement les fautes d'orthographe flagrantes si nécessaire, mais garde le sens et la structure EXACTE.
    
    Données à traiter : ${JSON.stringify(data)}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            daily: {
              type: Type.OBJECT,
              properties: {
                Lundi: { type: Type.OBJECT, properties: { Arabe: {type: Type.STRING}, Français: {type: Type.STRING} } },
                Mardi: { type: Type.OBJECT, properties: { Arabe: {type: Type.STRING}, Français: {type: Type.STRING} } },
                Mercredi: { type: Type.OBJECT, properties: { Arabe: {type: Type.STRING}, Français: {type: Type.STRING} } },
                Jeudi: { type: Type.OBJECT, properties: { Arabe: {type: Type.STRING}, Français: {type: Type.STRING} } },
                Vendredi: { type: Type.OBJECT, properties: { Arabe: {type: Type.STRING}, Français: {type: Type.STRING} } }
              }
            },
            weekly: {
              type: Type.OBJECT,
              properties: {
                Anglais: { type: Type.STRING },
                Maths: { type: Type.STRING }
              }
            }
          }
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      ...data,
      daily: result.daily || data.daily,
      weekly: result.weekly || data.weekly
    } as WeeklyHomework;
  } catch (error) {
    console.error("Gemini Error:", error);
    return data;
  }
};

export const generateNoticeBody = async (object: string, condense: boolean = false): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `
    RÔLE : Secrétaire administratif de l'école "Groupe Scolaire Boustane Alouloume".
    MISSION : Rédiger un avis professionnel et courtois aux parents d'élèves.
    OBJET : ${object}
    
    CONSIGNES ${condense ? 'CRITIQUES DE CONDENSATION' : ''} :
    - Langue : Français.
    - Style : Institutionnel.
    ${condense ? '- SOIS EXTRÊMEMENT CONCIS. Supprime les fioritures inutiles. Utilise des listes à puces si possible pour gagner de la place.' : '- Structure : Salutations, Corps du texte clair et informatif, Conclusion.'}
    - N'inclus pas de placeholder [Date] ou [Signature], juste le texte du corps.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return response.text || "";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Erreur lors de la génération du texte.";
  }
};
