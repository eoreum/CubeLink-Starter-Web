// CubeLink laser-show dual mode; D12 active-high output.
// UNO R3, TB6612FNG. Use an indicator LED on D12 during bench tests.
// Center both pots after startup to enable manual mode.
#include <Arduino.h>
const byte ENA=5,ENB=6,A1P=7,A2P=8,B1P=9,B2P=10,STBY=4,LED_PIN=12,STATUS_LED=13;
enum State { WAIT_MANUAL, MANUAL, PC_IDLE, PC_RUN };
State state=WAIT_MANUAL;
unsigned long last=0;
unsigned long centeredSince=0;
const int CENTER_LOW=462,CENTER_HIGH=562,MAX_PWM=150;
char buf[80]; byte used=0; bool overflow=false;
void off(){digitalWrite(STBY,LOW);analogWrite(ENA,0);analogWrite(ENB,0);digitalWrite(A1P,LOW);digitalWrite(A2P,LOW);digitalWrite(B1P,LOW);digitalWrite(B2P,LOW);digitalWrite(LED_PIN,LOW);}
void motor(byte en,byte a,byte b,int dir,int speed){analogWrite(en,0);digitalWrite(a,LOW);digitalWrite(b,LOW);if(dir&&speed){delay(20);digitalWrite(a,dir==1);digitalWrite(b,dir==2);analogWrite(en,min(speed,MAX_PWM));}}
bool manualMotor(byte en,byte a,byte b,int reading){
 int dir=reading>CENTER_HIGH?1:reading<CENTER_LOW?2:0;
 int speed=dir==1?map(reading,CENTER_HIGH+1,1023,1,MAX_PWM):dir==2?map(reading,CENTER_LOW-1,0,1,MAX_PWM):0;
 bool forward=dir==1,reverse=dir==2;
 if(digitalRead(a)!=forward||digitalRead(b)!=reverse)motor(en,a,b,dir,speed);
 else analogWrite(en,speed);
 return speed>0;
}
void ok(){Serial.println(F("CL:OK"));}
void err(){off();state=PC_IDLE;Serial.println(F("CL:ERR:UNSUPPORTED_OR_UNSAFE"));}
bool num(char* s,int &v){if(!s||!*s)return false;char* e;long x=strtol(s,&e,10);if(*e||x<0||x>255)return false;v=x;return true;}
void execute(){
 if(!strcmp(buf,"CL:HELLO")){off();state=PC_IDLE;last=millis();Serial.println(F("CL:LIVE:1.2.0-dual1"));return;}
 if(!strcmp(buf,"CL:RESET")){off();state=PC_IDLE;ok();return;}
 if(!strcmp(buf,"CL:MANUAL")&&state==PC_IDLE){off();centeredSince=0;state=WAIT_MANUAL;ok();return;}
 if(!strcmp(buf,"CL:ARM")){off();state=PC_RUN;last=millis();ok();return;}
 if(!strcmp(buf,"CL:PING")){if(state==PC_RUN){last=millis();ok();}else err();return;}
 if(state!=PC_RUN){err();return;}
 char* op=strtok(buf,",");int p,v; if(!op||!num(strtok(NULL,","),p)){err();return;}
 char* b=strtok(NULL,",");
 if(!strcmp(op,"AR")&&(p==A0||p==A1)){Serial.print(F("CL:VAL:"));Serial.print(p);Serial.print(':');Serial.println(analogRead(p));}
 else if(!strcmp(op,"PM")&&b&&((p==STBY||p==LED_PIN)&&!strcmp(b,"OUT"))){ok();}
 else if(!strcmp(op,"DW")&&num(b,v)&&v<=1&&p==STBY){digitalWrite(STBY,v);ok();}
 else if(!strcmp(op,"DW")&&num(b,v)&&v<=1&&p==LED_PIN){digitalWrite(LED_PIN,v?HIGH:LOW);ok();}
 else if(!strcmp(op,"MT")){int a,c,d,s;if(!num(b,a)||!num(strtok(NULL,","),c)||!num(strtok(NULL,","),d)||!num(strtok(NULL,","),s)||d>2||!((p==ENA&&a==A1P&&c==A2P)||(p==ENB&&a==B1P&&c==B2P))){err();return;}motor(p,a,c,d,s);ok();}
 else {err();return;}last=millis();
}
bool isCentered(int value){return value>=CENTER_LOW&&value<=CENTER_HIGH;}
void showCenterStatus(bool centeredA, bool centeredB){
 const unsigned long phase=millis()%1000UL;
 const bool flashA=!centeredA&&phase<140UL;
 const bool flashB=centeredA&&!centeredB&&(phase<140UL||(phase>=280UL&&phase<420UL));
 digitalWrite(STATUS_LED,(flashA||flashB)?HIGH:LOW);
}
void setup(){const byte pins[]={STBY,ENA,ENB,A1P,A2P,B1P,B2P,LED_PIN,STATUS_LED};for(byte p: pins){digitalWrite(p,LOW);pinMode(p,OUTPUT);}off();Serial.begin(9600);}
void loop(){while(Serial.available()){char c=Serial.read();if(c=='\r')continue;if(c=='\n'){if(!overflow){buf[used]=0;if(used)execute();}else err();used=0;overflow=false;}else if(used<sizeof(buf)-1)buf[used++]=c;else overflow=true;}
 if(state==PC_RUN&&millis()-last>1000UL){off();state=PC_IDLE;}
 if(state==WAIT_MANUAL||state==MANUAL){
  int a=analogRead(A0),b=analogRead(A1);
  if(state==WAIT_MANUAL){
   const bool centeredA=isCentered(a),centeredB=isCentered(b);
   showCenterStatus(centeredA,centeredB);
   const bool centered=centeredA&&centeredB;
   if(!centered)centeredSince=0;
   else if(!centeredSince)centeredSince=millis();
   else if(millis()>3000UL&&millis()-centeredSince>=300UL){
    state=MANUAL;
    digitalWrite(STBY,HIGH);
   }
  }
  if(state==MANUAL){
   digitalWrite(STATUS_LED,HIGH);
   const bool movingA=manualMotor(ENA,A1P,A2P,a);
   const bool movingB=manualMotor(ENB,B1P,B2P,b);
   digitalWrite(LED_PIN,(movingA||movingB)?HIGH:LOW);
  }
 }else digitalWrite(STATUS_LED,LOW);
 delay(5);
}
