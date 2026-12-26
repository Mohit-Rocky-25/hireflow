// Words often misspelled on resumes, and how they are written. Each left side is no word in any English.
// Skill names have their own check (v6/spelling.ts); British and American spellings are both right, so neither is here.
const PAIRS = `
deployement deployment|developement development|devlopment development|developped developed|devloped developed|develope develop
managment management|mangement management|enviroment environment|environement environment|requirment requirement|requirments requirements
responsibilty responsibility|responsibilites responsibilities|responsiblities responsibilities|responsibile responsible|responsable responsible
maintainance maintenance|maintenence maintenance|maintanance maintenance|implimented implemented|implimentation implementation|implementated implemented
sucessfully successfully|successfuly successfully|succesfully successfully|sucessful successful|succesful successful
recieved received|recieve receive|acheived achieved|acheive achieve|acheivement achievement|acheivements achievements|achievment achievement|achievments achievements
experiance experience|experince experience|expirience experience|expereince experience|knowlege knowledge|knowledege knowledge|knowldge knowledge
anaylsis analysis|anlaysis analysis|algoritm algorithm|algorithim algorithm|algorithims algorithms|algoritms algorithms
databse database|datbase database|databasse database|fuctionality functionality|functionlity functionality|functionalites functionalities
intergrated integrated|intergration integration|intregrated integrated|optimisied optimised|optimzed optimized|perfomance performance|performace performance
technolgy technology|technolgies technologies|techonology technology|techonologies technologies|techinical technical|techincal technical
colaborated collaborated|collabrated collaborated|colaboration collaboration|comunication communication|communcation communication|commmunication communication
certifcate certificate|certifcation certification|certfication certification|univeristy university|univercity university
engeneering engineering|enginnering engineering|enginering engineering|enginneering engineering|sofware software|softwere software
occured occurred|occurence occurrence|seperate separate|seperated separated|definately definitely|untill until|wich which|teh the
effeciency efficiency|efficency efficiency|efficent efficient|effecient efficient|accross across|adress address|refered referred|begining beginning
independant independent|independantly independently|assited assisted|assistence assistance|organisaton organisation|organzation organization|particpated participated|partcipated participated
desinged designed|desgined designed|dashbord dashboard|dashbords dashboards|interanl internal|proffesional professional|profesional professional|proffessional professional
`;

/** Misspelled word -> the right one. */
export const RESUME_SLIPS: ReadonlyMap<string, string> = new Map(
  PAIRS.split(/[|\n]/).map((x) => x.trim().split(/\s+/)).filter((x): x is [string, string] => x.length === 2)
);
